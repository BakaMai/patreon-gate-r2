import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { Readable } from "node:stream";
import { fileURLToPath } from "node:url";
import worker from "./src/index.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, "data");
const KV_FILE = path.join(DATA_DIR, "kv-store.json");
const R2_DIR = path.join(DATA_DIR, "r2-bucket");

class LocalFileKV {
  constructor(filePath) {
    this.filePath = filePath;
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    if (!fs.existsSync(filePath)) fs.writeFileSync(filePath, "{}", "utf8");
  }
  _readAll() {
    try { return JSON.parse(fs.readFileSync(this.filePath, "utf8")); } catch { return {}; }
  }
  _writeAll(obj) {
    const tmp = `${this.filePath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(obj, null, 2), "utf8");
    fs.renameSync(tmp, this.filePath);
  }
  async get(key, type = "text") {
    const store = this._readAll();
    if (!(key in store)) return null;
    return type === "json" ? JSON.parse(store[key]) : String(store[key]);
  }
  async put(key, value) {
    const store = this._readAll();
    store[key] = typeof value === "string" ? value : JSON.stringify(value);
    this._writeAll(store);
  }
  async delete(key) {
    const store = this._readAll();
    delete store[key];
    this._writeAll(store);
  }
}

// Local disk simulation of Cloudflare Workers R2Bucket (including Multipart Upload & Byte Ranges!)
export class LocalFileR2 {
  constructor(rootDir) {
    this.objDir = path.join(rootDir, "objects");
    this.metaFile = path.join(rootDir, "meta.json");
    this.mpuDir = path.join(rootDir, "mpu");
    fs.mkdirSync(this.objDir, { recursive: true });
    fs.mkdirSync(this.mpuDir, { recursive: true });
    if (!fs.existsSync(this.metaFile)) fs.writeFileSync(this.metaFile, "{}", "utf8");
  }
  _readMeta() {
    try { return JSON.parse(fs.readFileSync(this.metaFile, "utf8")); } catch { return {}; }
  }
  _writeMeta(m) {
    fs.writeFileSync(this.metaFile, JSON.stringify(m, null, 2), "utf8");
  }
  _filePath(key) {
    const h = crypto.createHash("sha256").update(key).digest("hex");
    return path.join(this.objDir, h + ".bin");
  }
  async _toBuffer(val) {
    if (Buffer.isBuffer(val)) return val;
    if (val instanceof ArrayBuffer) return Buffer.from(val);
    if (ArrayBuffer.isView(val)) return Buffer.from(val.buffer, val.byteOffset, val.byteLength);
    if (typeof val === "string") return Buffer.from(val, "utf8");
    if (val && typeof val.arrayBuffer === "function") return Buffer.from(await val.arrayBuffer());
    if (val && typeof val.getReader === "function") {
      const reader = val.getReader();
      const chunks = [];
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(Buffer.from(value));
      }
      return Buffer.concat(chunks);
    }
    return Buffer.alloc(0);
  }
  async put(key, value, options = {}) {
    const buf = await this._toBuffer(value);
    fs.writeFileSync(this._filePath(key), buf);
    const meta = this._readMeta();
    const etag = `"${crypto.createHash("md5").update(buf).digest("hex")}"`;
    meta[key] = {
      key,
      size: buf.length,
      uploaded: new Date().toISOString(),
      httpEtag: etag,
      httpMetadata: options.httpMetadata || {},
    };
    this._writeMeta(meta);
    return meta[key];
  }
  async head(key) {
    const meta = this._readMeta()[key];
    if (!meta || !fs.existsSync(this._filePath(key))) return null;
    return { ...meta, uploaded: new Date(meta.uploaded) };
  }
  async get(key, options = {}) {
    const meta = await this.head(key);
    if (!meta) return null;
    const fp = this._filePath(key);
    let start = 0;
    let end = meta.size - 1;
    if (options?.range && typeof options.range.offset === "number") {
      start = options.range.offset;
      if (typeof options.range.length === "number") {
        end = Math.min(meta.size - 1, start + options.range.length - 1);
      }
    }
    const stream = meta.size === 0
      ? Readable.toWeb(Readable.from([]))
      : Readable.toWeb(fs.createReadStream(fp, { start, end }));
    return { ...meta, body: stream };
  }
  async delete(keyOrKeys) {
    const keys = Array.isArray(keyOrKeys) ? keyOrKeys : [keyOrKeys];
    const meta = this._readMeta();
    for (const key of keys) {
      delete meta[key];
      const fp = this._filePath(key);
      if (fs.existsSync(fp)) fs.unlinkSync(fp);
    }
    this._writeMeta(meta);
  }
  async list(options = {}) {
    const meta = this._readMeta();
    const prefix = options?.prefix ? String(options.prefix) : "";
    const objects = Object.values(meta)
      .filter((m) => (!prefix || m.key.startsWith(prefix)) && fs.existsSync(this._filePath(m.key)))
      .map((m) => ({ ...m, uploaded: new Date(m.uploaded) }));
    return { objects, truncated: false };
  }
  async createMultipartUpload(key, options = {}) {
    const uploadId = crypto.randomUUID();
    const dir = path.join(this.mpuDir, uploadId);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "info.json"), JSON.stringify({ key, options }), "utf8");
    return { key, uploadId };
  }
  resumeMultipartUpload(key, uploadId) {
    const self = this;
    const dir = path.join(this.mpuDir, uploadId);
    return {
      key,
      uploadId,
      async uploadPart(partNumber, value) {
        if (!fs.existsSync(dir)) throw new Error("Multipart upload not found");
        const buf = await self._toBuffer(value);
        const etag = crypto.createHash("md5").update(buf).digest("hex");
        fs.writeFileSync(path.join(dir, `part_${partNumber}.bin`), buf);
        return { partNumber, etag };
      },
      async complete(parts) {
        if (!fs.existsSync(dir)) throw new Error("Multipart upload not found");
        const info = JSON.parse(fs.readFileSync(path.join(dir, "info.json"), "utf8"));
        const sorted = [...parts].sort((a, b) => a.partNumber - b.partNumber);
        const outFp = self._filePath(key);
        const ws = fs.createWriteStream(outFp);
        let total = 0;
        const hash = crypto.createHash("md5");
        for (const p of sorted) {
          const pBuf = fs.readFileSync(path.join(dir, `part_${p.partNumber}.bin`));
          total += pBuf.length;
          hash.update(pBuf);
          ws.write(pBuf);
        }
        await new Promise((r) => ws.end(r));
        fs.rmSync(dir, { recursive: true, force: true });
        const meta = self._readMeta();
        meta[key] = {
          key,
          size: total,
          uploaded: new Date().toISOString(),
          httpEtag: `"${hash.digest("hex")}-${sorted.length}"`,
          httpMetadata: info.options?.httpMetadata || {},
        };
        self._writeMeta(meta);
        return meta[key];
      },
      async abort() {
        fs.rmSync(dir, { recursive: true, force: true });
      },
    };
  }
}

function startLocalServer() {
  const localKV = new LocalFileKV(KV_FILE);
  const localR2 = new LocalFileR2(R2_DIR);

  function loadEnv() {
    const env = { ...process.env, GATE_KV: localKV, GATE_R2: localR2 };
    const devVarsPath = path.join(__dirname, ".dev.vars");
    if (fs.existsSync(devVarsPath)) {
      for (const rawLine of fs.readFileSync(devVarsPath, "utf8").split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line || line.startsWith("#")) continue;
        const eq = line.indexOf("=");
        if (eq === -1) continue;
        const k = line.slice(0, eq).trim();
        let v = line.slice(eq + 1).trim();
        if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
        env[k] = v;
      }
    }
    return env;
  }

  const PORT = Number(process.env.PORT || 8788);
  const server = http.createServer(async (req, res) => {
    try {
      const env = loadEnv();
      const fullUrl = `http://${req.headers.host || `localhost:${PORT}`}${req.url || "/"}`;
      const headers = new Headers();
      for (const [k, v] of Object.entries(req.headers)) {
        if (Array.isArray(v)) v.forEach((item) => headers.append(k, item));
        else if (v !== undefined) headers.set(k, v);
      }

      const hasBody = req.method !== "GET" && req.method !== "HEAD";
      const webReq = new Request(fullUrl, {
        method: req.method,
        headers,
        body: hasBody ? Readable.toWeb(req) : undefined,
        duplex: hasBody ? "half" : undefined,
      });
      const webResp = await worker.fetch(webReq, env);

      res.statusCode = webResp.status;
      webResp.headers.forEach((v, k) => {
        if (k.toLowerCase() !== "set-cookie") res.setHeader(k, v);
      });
      if (typeof webResp.headers.getSetCookie === "function") {
        const cookies = webResp.headers.getSetCookie();
        if (cookies.length > 0) res.setHeader("Set-Cookie", cookies);
      }
      if (!webResp.body) {
        res.end();
        return;
      }
      Readable.fromWeb(webResp.body).pipe(res);
    } catch (err) {
      console.error("Server error:", err);
      res.statusCode = 500;
      res.end("Internal Server Error");
    }
  });

  server.listen(PORT, "127.0.0.1", () => {
    console.log(`Patreon Gate R2 running at http://localhost:${PORT}`);
    console.log(`Creator Admin Console at http://localhost:${PORT}/admin`);
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  startLocalServer();
}
