import { SUPPORTED_LANGS, FRONT_I18N, ADMIN_I18N, detectLang, fmtI18n } from "./i18n.mjs";

const STATE_TTL_MS = 10 * 60 * 1000; // OAuth state 10 分钟有效
const ADMIN_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 管理员会话 7 天有效
const RETENTION_MS = 90 * 24 * 60 * 60 * 1000; // 成功发放记录保留 90 天（覆盖 Patreon 60 天退款申诉期）
const BURST_WINDOW_MS = 10 * 60 * 1000; // 10 分钟滑动窗口统计连登峰值
const KV_CONFIG_KEY = "gate_config_v1";
const KV_RECENT_FEED_KEY = "gate_audit_logs_v1"; // 滚动最近 100 条实时领链与拦截动态（满 100 自动淘汰，不长期占空间）
const KV_DELIVERY_KEY = "gate_deliveries_en_v1"; // 独立 90 天纯英文成功发放存证库（绝不被拦截记录冲掉）
const MAX_STORED_DELIVERIES = 1000; // 存满 1000 个独立 (UID+作品) 仅约 350KB，远低于 KV 单键 25MB 上限
const RECENT_UI_LIMIT = 100;
const R2_FREE_QUOTA_BYTES = 10_000_000_000; // Cloudflare R2 Free Tier: 10.00 GB (10^9 Decimal Bytes)
const R2_SAFE_UPLOAD_CAP_BYTES = 9_850_000_000; // 9.85 GB Hard Kill Switch below 10.00 GB free cap
const DEFAULT_DL_TTL_MINUTES = 15; // Default signed download link expiry: 15 minutes
const DEFAULT_DAILY_MOD_LIMIT = 20; // Default 24h distinct-MOD download cap per account (0 = unlimited)
const NEW_BADGE_WINDOW_MS = 7 * 24 * 60 * 60 * 1000; // Files uploaded within 7 days get NEW badge

function toHex(bytes) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function fromHex(hex) {
  if (!hex || hex.length % 2 !== 0 || !/^[0-9a-f]+$/i.test(hex)) return null;
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

async function importHmacKey(secret) {
  return crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}

async function hmacSignHex(secret, message) {
  const key = await importHmacKey(secret);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message));
  return toHex(new Uint8Array(sig));
}

async function hmacVerifyHex(secret, message, sigHex) {
  const sigBytes = fromHex(sigHex);
  if (!sigBytes) return false;
  const key = await importHmacKey(secret);
  return crypto.subtle.verify("HMAC", key, sigBytes, new TextEncoder().encode(message));
}

async function createSignedState(secret, mode, itemKey) {
  const nonceBytes = new Uint8Array(16);
  crypto.getRandomValues(nonceBytes);
  const safeMode = mode === "admin" ? "admin" : "claim";
  const payload = `${Date.now()}.${toHex(nonceBytes)}.${safeMode}.${encodeURIComponent(itemKey || "default")}`;
  const sig = await hmacSignHex(secret, payload);
  return `${payload}.${sig}`;
}

async function verifySignedState(secret, stateParam, cookieValue) {
  if (!cookieValue || cookieValue !== stateParam) {
    return { ok: false };
  }
  const parts = String(stateParam).split(".");
  if (parts.length !== 5) return { ok: false };
  const [tsStr, nonce, mode, encItem, sigHex] = parts;
  const ts = Number(tsStr);
  if (!Number.isFinite(ts) || Math.abs(Date.now() - ts) > STATE_TTL_MS) {
    return { ok: false };
  }
  const payload = `${tsStr}.${nonce}.${mode}.${encItem}`;
  const valid = await hmacVerifyHex(secret, payload, sigHex);
  if (!valid) return { ok: false };
  return { ok: true, mode, itemKey: decodeURIComponent(encItem) };
}

async function createAdminSession(secret, userId, userName) {
  const csrfBytes = new Uint8Array(16);
  crypto.getRandomValues(csrfBytes);
  const csrfToken = toHex(csrfBytes);
  const exp = Date.now() + ADMIN_TTL_MS;
  const payload = `${exp}.${encodeURIComponent(userId)}.${encodeURIComponent(userName)}.${csrfToken}`;
  const sig = await hmacSignHex(secret, payload);
  return { cookieValue: `${payload}.${sig}`, csrfToken };
}

async function verifyAdminSession(secret, cookieValue) {
  if (!cookieValue) return null;
  const parts = String(cookieValue).split(".");
  if (parts.length !== 5) return null;
  const [expStr, encUid, encName, csrfToken, sigHex] = parts;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || Date.now() > exp) return null;
  const payload = `${expStr}.${encUid}.${encName}.${csrfToken}`;
  const valid = await hmacVerifyHex(secret, payload, sigHex);
  if (!valid) return null;
  return {
    userId: decodeURIComponent(encUid),
    userName: decodeURIComponent(encName),
    csrfToken,
  };
}

function getStateCookieName(isHttps) {
  return isHttps ? "__Host-patreon_oauth_state" : "patreon_oauth_state";
}

function getAdminCookieName(isHttps) {
  return isHttps ? "__Host-patreon_admin_session" : "patreon_admin_session";
}

function getCookie(cookieHeader, name) {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k === name) return rest.join("=");
  }
  return null;
}

function formatCookie(name, value, { isHttps, maxAge, httpOnly = true }) {
  return `${name}=${value}; Path=/;${httpOnly ? " HttpOnly;" : ""}${isHttps ? " Secure;" : ""} SameSite=Lax; Max-Age=${maxAge}`;
}

function escapeHtml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getClientIpAndCountry(request) {
  const ip = request.headers.get("CF-Connecting-IP") || request.headers.get("X-Forwarded-For")?.split(",")[0]?.trim() || "127.0.0.1";
  const country = request.cf?.country || request.headers.get("CF-IPCountry") || "LOCAL";
  return { ip, country, tag: `${ip} (${country})` };
}

function getSigningSecret(env, purpose) {
  const custom = String(env.HMAC_STATE_SECRET || "").trim();
  if (custom.length >= 16) return `${purpose}:${custom}`;
  const clientSec = String(env.PATREON_CLIENT_SECRET || "").trim();
  return `patreon-gate-r2-v1:${purpose}:${clientSec}`;
}

function getRedirectUri(env, urlObj) {
  const explicit = String(env["PATREON_REDIRECT_URI"] || "").trim();
  return explicit || `${urlObj.origin}/auth/callback`;
}

function sanitizeFolderName(raw) {
  return String(raw || "")
    .replace(/[\\/]+/g, "")
    .replace(/\.{2,}/g, "")
    .replace(/[\x00-\x1f\x7f<>:"|?*]/g, "_")
    .trim()
    .replace(/^\.+|\.+$/g, "")
    .slice(0, 60);
}

function sanitizeR2Key(rawName) {
  const parts = String(rawName || "")
    .replace(/\\/g, "/")
    .split("/")
    .map((seg) => seg.trim().replace(/^\.+|\.+$/g, "").replace(/[\x00-\x1f\x7f<>:"|?*]/g, "_"))
    .filter((seg) => seg && seg !== "." && seg !== "..");
  if (parts.length === 0) return `mod_${Date.now()}.zip`;
  if (parts.length === 1) return parts[0].slice(0, 160);
  const folder = sanitizeFolderName(parts[0]);
  const file = parts.slice(1).join("_").slice(0, 160);
  return folder ? `${folder}/${file}` : file;
}

function splitR2KeyFolder(key) {
  const s = String(key || "");
  const slash = s.indexOf("/");
  if (slash <= 0) return { folder: "", fileName: s };
  return { folder: s.slice(0, slash), fileName: s.slice(slash + 1) };
}

function formatBytesHuman(bytes) {
  const n = Number(bytes || 0);
  if (n >= 1_000_000_000) return (n / 1_000_000_000).toFixed(2) + " GB";
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + " MB";
  if (n >= 1_000) return (n / 1_000).toFixed(1) + " KB";
  return n + " B";
}

async function listR2ModsAndQuota(env, configuredFolders = []) {
  const folderSet = new Set((Array.isArray(configuredFolders) ? configuredFolders : []).map(sanitizeFolderName).filter(Boolean));
  if (!env.GATE_R2) {
    return {
      quotaBytes: R2_FREE_QUOTA_BYTES,
      usedBytes: 0,
      remainingBytes: R2_FREE_QUOTA_BYTES,
      folders: Array.from(folderSet).sort(),
      files: [],
    };
  }
  const files = [];
  let usedBytes = 0;
  let cursor = undefined;
  for (let page = 0; page < 10; page++) {
    const listed = await env.GATE_R2.list(cursor ? { limit: 1000, cursor } : { limit: 1000 });
    for (const obj of listed?.objects || []) {
      const sz = Number(obj.size || 0);
      usedBytes += sz;
      const upIso = obj.uploaded instanceof Date ? obj.uploaded.toISOString() : String(obj.uploaded || new Date().toISOString());
      const { folder, fileName } = splitR2KeyFolder(obj.key);
      if (folder) folderSet.add(folder);
      files.push({ key: obj.key, folder, fileName, size: sz, uploaded: upIso });
    }
    if (!listed?.truncated || !listed?.cursor) break;
    cursor = listed.cursor;
  }
  files.sort((a, b) => (Date.parse(b.uploaded) || 0) - (Date.parse(a.uploaded) || 0));
  return {
    quotaBytes: R2_FREE_QUOTA_BYTES,
    usedBytes,
    remainingBytes: Math.max(0, R2_FREE_QUOTA_BYTES - usedBytes),
    folders: Array.from(folderSet).sort((a, b) => a.localeCompare(b)),
    files,
  };
}

async function listR2PrefixFiles(env, folderName) {
  const clean = sanitizeFolderName(folderName);
  if (!clean || !env.GATE_R2) return [];
  const prefix = `${clean}/`;
  const out = [];
  let cursor = undefined;
  for (let page = 0; page < 5; page++) {
    const listed = await env.GATE_R2.list(cursor ? { prefix, limit: 1000, cursor } : { prefix, limit: 1000 });
    for (const obj of listed?.objects || []) {
      const upIso = obj.uploaded instanceof Date ? obj.uploaded.toISOString() : String(obj.uploaded || new Date().toISOString());
      out.push({ key: obj.key, size: Number(obj.size || 0), uploaded: upIso });
    }
    if (!listed?.truncated || !listed?.cursor) break;
    cursor = listed.cursor;
  }
  out.sort((a, b) => (Date.parse(b.uploaded) || 0) - (Date.parse(a.uploaded) || 0));
  return out;
}

function toBase64UrlUtf8(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64UrlUtf8(b64u) {
  let b64 = String(b64u || "").replace(/-/g, "+").replace(/_/g, "/");
  while (b64.length % 4 !== 0) b64 += "=";
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(out);
}

async function createSignedR2Url(dlSecret, r2Key, userId, clientIp, ttlMinutes, bindIp) {
  const safeMins = Math.min(1440, Math.max(3, Number(ttlMinutes || DEFAULT_DL_TTL_MINUTES)));
  const exp = Date.now() + safeMins * 60 * 1000;
  const ipField = bindIp ? String(clientIp || "127.0.0.1") : "*";
  const payloadB64 = toBase64UrlUtf8(JSON.stringify({ exp, key: String(r2Key), uid: String(userId), ip: ipField }));
  const sig = await hmacSignHex(dlSecret, payloadB64);
  const baseName = r2Key.split("/").pop() || "download.bin";
  return `/dl/${encodeURIComponent(baseName)}?t=${encodeURIComponent(`${payloadB64}.${sig}`)}`;
}

async function verifySignedR2Token(dlSecret, tokenStr) {
  if (!tokenStr) return { ok: false, reason: "invalid" };
  const parts = String(tokenStr).split(".");
  if (parts.length !== 2) return { ok: false, reason: "invalid" };
  const [payloadB64, sigHex] = parts;
  const valid = await hmacVerifyHex(dlSecret, payloadB64, sigHex);
  if (!valid) return { ok: false, reason: "invalid" };
  let data;
  try {
    data = JSON.parse(fromBase64UrlUtf8(payloadB64));
  } catch {
    return { ok: false, reason: "invalid" };
  }
  const exp = Number(data?.exp);
  if (!Number.isFinite(exp) || Date.now() > exp) return { ok: false, reason: "expired" };
  return {
    ok: true,
    r2Key: String(data.key || ""),
    userId: String(data.uid || ""),
    boundIp: String(data.ip || "*"),
  };
}

async function checkKvDailyDistinctModQuota(kv, patreonUid, r2Key, dailyLimit) {
  const cap = Number(dailyLimit || 0);
  if (!kv || cap <= 0 || !patreonUid) return { allowed: true };
  const utcDay = new Date().toISOString().slice(0, 10);
  const kvKey = `gate_dl_quota_v1:${utcDay}:${patreonUid}`;
  let list = [];
  try {
    const raw = await kv.get(kvKey, "json");
    if (Array.isArray(raw)) list = raw;
  } catch {}
  if (list.includes(r2Key)) return { allowed: true, count: list.length };
  if (list.length >= cap) return { allowed: false, count: list.length };
  list.push(r2Key);
  try {
    await kv.put(kvKey, JSON.stringify(list), { expirationTtl: 90000 });
  } catch {}
  return { allowed: true, count: list.length };
}

async function loadGateConfig(env) {
  if (env.GATE_KV) {
    const saved = await env.GATE_KV.get(KV_CONFIG_KEY, "json");
    if (saved && saved.items && typeof saved.items === "object") {
      if (saved.dailyModLimit === undefined) saved.dailyModLimit = DEFAULT_DAILY_MOD_LIMIT;
      return saved;
    }
  }

  let seedItems = {};
  if (env.REWARDS_CONFIG_JSON) {
    const parsed =
      typeof env.REWARDS_CONFIG_JSON === "string"
        ? JSON.parse(env.REWARDS_CONFIG_JSON)
        : env.REWARDS_CONFIG_JSON;
    seedItems = parsed || {};
  }

  const tierMap = new Map();
  for (const pack of Object.values(seedItems)) {
    for (const t of pack?.tiers || []) {
      if (t.tierId) {
        tierMap.set(String(t.tierId), {
          tierId: String(t.tierId),
          title: t.tierName || `Tier ${t.tierId}`,
          amountCents: Number(t.minAmountCents || 0),
          published: true,
        });
      }
    }
  }

  for (const [k, pack] of Object.entries(seedItems)) {
    seedItems[k] = {
      enabled: pack.enabled !== false,
      title: pack.title || k,
      subtitle: pack.subtitle || "",
      tiers: Array.isArray(pack.tiers) ? pack.tiers : [],
    };
  }

  const initial = {
    campaignId: String(env.TARGET_CAMPAIGN_ID || ""),
    creatorUserId: String(env.CREATOR_USER_ID || ""),
    campaignName: "Creator",
    campaignUrl: env.CREATOR_CAMPAIGN_URL || "https://www.patreon.com",
    knownTiers: Array.from(tierMap.values()),
    blockedUserIds: String(env.BLOCKED_USER_IDS || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
    allowFreeTrial: String(env.ALLOW_FREE_TRIAL) === "true",
    r2Folders: [],
    allowR2Overage: false,
    dlTtlMinutes: DEFAULT_DL_TTL_MINUTES,
    dailyModLimit: DEFAULT_DAILY_MOD_LIMIT,
    bindDlToIp: true,
    items: Object.keys(seedItems).length > 0 ? seedItems : {
      default: {
        enabled: true,
        title: "Patreon Subscriber Reward Center",
        subtitle: "Sign in with your active paid Patreon account to unlock download links ($0 Free followers are excluded).",
        tiers: [],
      },
    },
    updatedAt: new Date().toISOString(),
  };

  if (env.GATE_KV) {
    await env.GATE_KV.put(KV_CONFIG_KEY, JSON.stringify(initial));
  }
  return initial;
}

async function saveGateConfig(env, cfg) {
  cfg.updatedAt = new Date().toISOString();
  if (!env.GATE_KV) throw new Error("Missing GATE_KV binding");
  await env.GATE_KV.put(KV_CONFIG_KEY, JSON.stringify(cfg));
}

// 仅记录真实付费订户已成功发放（DELIVERED）的纯英文标准化凭证（自动排除创作者本人预览）+ 连登机器人统计 + 90天自动淘汰
async function recordEnglishDelivery(env, info) {
  if (info.isCreatorSelf) return;
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();

  if (!env.GATE_KV) return;
  try {
    const rawList = (await env.GATE_KV.get(KV_DELIVERY_KEY, "json")) || [];
    const cutoffMs = nowMs - RETENTION_MS;
    // 自动淘汰超过 90 天的过期记录，并过滤历史遗留的创作者本人预览记录
    const list = (Array.isArray(rawList) ? rawList : []).filter((r) => {
      if (info.creatorUid && String(r?.patreon_user_id) === String(info.creatorUid)) return false;
      if (Array.isArray(r?.risk_flags) && r.risk_flags.includes("CREATOR_PREVIEW")) return false;
      const t = Date.parse(r?.last_delivered_utc || "");
      return Number.isFinite(t) && t >= cutoffMs;
    });

    const idx = list.findIndex(
      (r) =>
        String(r.patreon_user_id) === String(info.userId) &&
        String(r.reward_item) === String(info.itemKey),
    );

    let entry;
    if (idx !== -1) {
      const prev = list.splice(idx, 1)[0];
      const prevLastMs = Date.parse(prev.last_delivered_utc || "") || nowMs;
      const intervalSec = Math.max(0, Math.round((nowMs - prevLastMs) / 1000));
      const prevMinInterval =
        typeof prev.min_interval_sec === "number" ? prev.min_interval_sec : null;
      const minIntervalSec =
        prevMinInterval === null ? intervalSec : Math.min(prevMinInterval, intervalSec);

      // 10 分钟滑动窗口连登统计
      const prevHits = Array.isArray(prev.recent_hit_ts) ? prev.recent_hit_ts : [prevLastMs];
      const windowHits = prevHits.filter((ts) => nowMs - ts <= BURST_WINDOW_MS);
      windowHits.push(nowMs);
      const burst10m = windowHits.length;
      const maxBurst10m = Math.max(Number(prev.max_burst_10m || 1), burst10m);

      // 合并最多 8 个不同 IP(Country)
      const ipSet = new Set(Array.isArray(prev.ip_history) ? prev.ip_history : []);
      ipSet.add(info.ipTag);
      const ipHistory = Array.from(ipSet).slice(-8);

      const countries = new Set(
        ipHistory.map((s) => (s.match(/\(([A-Z]+)\)$/) || [])[1]).filter(Boolean),
      );

      const flags = [];
      if (maxBurst10m >= 4) flags.push(`RAPID_BURST_10M(${maxBurst10m})`);
      if (minIntervalSec !== null && minIntervalSec <= 15) flags.push(`BOT_INTERVAL(${minIntervalSec}s)`);
      if (ipHistory.length >= 3) flags.push(`MULTI_IP(${ipHistory.length})`);
      if (countries.size >= 2) flags.push(`MULTI_COUNTRY(${Array.from(countries).join("/")})`);
      if (info.isCreatorSelf) flags.push("CREATOR_PREVIEW");

      entry = {
        status: "DELIVERED",
        patreon_user_id: String(info.userId),
        patreon_username: String(info.userName),
        patreon_email: String(info.userEmail || ""),
        campaign_id: String(info.campaignId || ""),
        reward_item: String(info.itemKey),
        unlocked_tiers: String(info.unlockedTiersEn),
        delivered_url: String(info.deliveredUrl),
        first_delivered_utc: prev.first_delivered_utc || nowIso,
        last_delivered_utc: nowIso,
        access_count: Number(prev.access_count || 1) + 1,
        burst_10m_current: burst10m,
        max_burst_10m: maxBurst10m,
        last_interval_sec: intervalSec,
        min_interval_sec: minIntervalSec,
        recent_hit_ts: windowHits.slice(-30),
        ip_history: ipHistory,
        risk_flags: flags,
        verification: "Patreon OAuth 2.0 Authorization Code + API v2 /identity",
      };
    } else {
      const flags = info.isCreatorSelf ? ["CREATOR_PREVIEW"] : [];
      entry = {
        status: "DELIVERED",
        patreon_user_id: String(info.userId),
        patreon_username: String(info.userName),
        patreon_email: String(info.userEmail || ""),
        campaign_id: String(info.campaignId || ""),
        reward_item: String(info.itemKey),
        unlocked_tiers: String(info.unlockedTiersEn),
        delivered_url: String(info.deliveredUrl),
        first_delivered_utc: nowIso,
        last_delivered_utc: nowIso,
        access_count: 1,
        burst_10m_current: 1,
        max_burst_10m: 1,
        last_interval_sec: null,
        min_interval_sec: null,
        recent_hit_ts: [nowMs],
        ip_history: [info.ipTag],
        risk_flags: flags,
        verification: "Patreon OAuth 2.0 Authorization Code + API v2 /identity",
      };
    }

    list.unshift(entry);
    if (list.length > MAX_STORED_DELIVERIES) list.length = MAX_STORED_DELIVERIES;
    await env.GATE_KV.put(KV_DELIVERY_KEY, JSON.stringify(list));
    console.log(JSON.stringify({ event: "REWARD_DELIVERED", ...entry, recent_hit_ts: undefined }));
  } catch (e) {
    console.error("Failed to record delivery:", e);
  }
}

async function getDeliveryRecords(env, creatorUid = "") {
  if (!env.GATE_KV) return [];
  const raw = (await env.GATE_KV.get(KV_DELIVERY_KEY, "json")) || [];
  const cutoffMs = Date.now() - RETENTION_MS;
  return (Array.isArray(raw) ? raw : []).filter((r) => {
    if (creatorUid && String(r?.patreon_user_id) === String(creatorUid)) return false;
    if (Array.isArray(r?.risk_flags) && r.risk_flags.includes("CREATOR_PREVIEW")) return false;
    const t = Date.parse(r?.last_delivered_utc || "");
    return Number.isFinite(t) && t >= cutoffMs;
  });
}

// 兼容旧版 gate_audit_logs_v1 字段并自动补算连登与秒级间隔统计
function normalizeRecentFeedList(rawList, creatorUid = "") {
  const arr = Array.isArray(rawList) ? rawList.slice(0, RECENT_UI_LIMIT) : [];
  // 按时间从旧到新回放一遍，确保旧记录也能算出准确的连登统计
  const chronological = arr
    .map((r) => {
      const isOk = r?.status === "DELIVERED" || r?.event === "grant_link";
      const uid = String(r?.userId ?? r?.patreon_user_id ?? "");
      const isCreator = Boolean(r?.isCreatorSelf || (creatorUid && uid === String(creatorUid)));
      let detail = r?.detailEn || "";
      if (!detail) {
        if (isOk) {
          const tiers = Array.isArray(r?.unlockedTiers) ? r.unlockedTiers.join(", ") : "";
          detail = isCreator ? "Creator Owner (Preview)" : tiers ? `Unlocked Tiers: ${tiers}` : "Reward Delivered";
        } else {
          detail = r?.rejectReason || "Access Denied";
        }
      }
      const rawIp = r?.ipTag || r?.clientIp || "127.0.0.1 (LOCAL)";
      const ipTag = rawIp === "local" ? "127.0.0.1 (LOCAL)" : String(rawIp);
      return {
        status: isOk ? "DELIVERED" : "BLOCKED",
        at: r?.at || new Date().toISOString(),
        item: String(r?.item || "default"),
        userId: uid,
        userName: String(r?.userName || `User#${uid}`),
        userEmail: String(r?.userEmail || ""),
        detailEn: String(detail),
        deliveredUrl: String(r?.deliveredUrl || ""),
        ipTag,
        isCreatorSelf: isCreator,
        uidHits: typeof r?.uidHits === "number" ? r.uidHits : null,
        burst10m: typeof r?.burst10m === "number" ? r.burst10m : null,
        minGapSec: r?.minGapSec !== undefined ? r.minGapSec : null,
        riskFlags: Array.isArray(r?.riskFlags) ? r.riskFlags : null,
      };
    })
    .reverse();

  const perUid = new Map();
  for (const item of chronological) {
    const tMs = Date.parse(item.at) || Date.now();
    const isQuotaEvt = item.item === "dl-quota";
    const st = perUid.get(item.userId) || { count: 0, tsList: [], minGap: null, ips: new Set() };
    st.ips.add(item.ipTag);

    if (!isQuotaEvt) {
      if (st.tsList.length > 0) {
        const gap = Math.max(0, Math.round((tMs - st.tsList[st.tsList.length - 1]) / 1000));
        st.minGap = st.minGap === null ? gap : Math.min(st.minGap, gap);
      }
      st.count += 1;
      st.tsList = st.tsList.filter((prevTs) => tMs - prevTs <= BURST_WINDOW_MS);
      st.tsList.push(tMs);
    } else {
      st.tsList = st.tsList.filter((prevTs) => tMs - prevTs <= BURST_WINDOW_MS);
    }
    perUid.set(item.userId, st);

    item.uidHits = Math.max(1, st.count);
    item.burst10m = Math.max(isQuotaEvt ? 0 : 1, st.tsList.length);
    item.minGapSec = st.minGap;

    const countries = new Set(
      Array.from(st.ips)
        .map((s) => (s.match(/\(([A-Z]+)\)$/) || [])[1])
        .filter(Boolean),
    );
    const flags = [];
    if (isQuotaEvt) {
      flags.push("DAILY_QUOTA_CAP");
    } else {
      if (item.burst10m >= 4) flags.push(`RAPID_BURST_10M(${item.burst10m})`);
      if (item.minGapSec !== null && item.minGapSec <= 15) flags.push(`BOT_INTERVAL(${item.minGapSec}s)`);
    }
    if (st.ips.size >= 3) flags.push(`MULTI_IP(${st.ips.size})`);
    if (countries.size >= 2) flags.push(`MULTI_COUNTRY(${Array.from(countries).join("/")})`);
    if (item.isCreatorSelf) flags.push("CREATOR_PREVIEW");
    item.riskFlags = flags;
  }

  return chronological.reverse();
}

// 记录最近 100 条实时领链与拦截动态（同时覆盖 DELIVERED 和 BLOCKED，满 100 条自动滚动淘汰）
async function recordRecentFeedEvent(env, info) {
  if (!env.GATE_KV) return;
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const itemKey = String(info.itemKey || "default");
  const isQuotaEvt = itemKey === "dl-quota";
  try {
    const raw = (await env.GATE_KV.get(KV_RECENT_FEED_KEY, "json")) || [];
    const list = normalizeRecentFeedList(raw, info.creatorUid || "");

    if (
      isQuotaEvt &&
      list.length > 0 &&
      list[0].item === "dl-quota" &&
      String(list[0].userId) === String(info.userId) &&
      nowMs - (Date.parse(list[0].at) || 0) <= 60000
    ) {
      list[0].at = nowIso;
      list[0].detailEn = String(info.detailEn || list[0].detailEn);
      list[0].deliveredUrl = String(info.deliveredUrl || list[0].deliveredUrl);
      await env.GATE_KV.put(KV_RECENT_FEED_KEY, JSON.stringify(list));
      return;
    }

    const sameUid = list.filter((x) => String(x.userId) === String(info.userId));
    const sameUidAuth = sameUid.filter((x) => x.item !== "dl-quota");

    const uidHits = isQuotaEvt ? Math.max(1, sameUidAuth.length) : sameUidAuth.length + 1;
    let minGapSec = sameUidAuth.length > 0 && typeof sameUidAuth[0].minGapSec === "number" ? sameUidAuth[0].minGapSec : null;
    if (!isQuotaEvt && sameUidAuth.length > 0) {
      const prevMs = Date.parse(sameUidAuth[0].at);
      if (Number.isFinite(prevMs)) {
        const gap = Math.max(0, Math.round((nowMs - prevMs) / 1000));
        minGapSec = minGapSec === null ? gap : Math.min(minGapSec, gap);
      }
    }

    const burst10m =
      sameUidAuth.filter((x) => {
        const t = Date.parse(x.at);
        return Number.isFinite(t) && nowMs - t <= BURST_WINDOW_MS;
      }).length + (isQuotaEvt ? 0 : 1);

    const ipSet = new Set(sameUid.map((x) => x.ipTag).filter(Boolean));
    ipSet.add(info.ipTag);
    const countries = new Set(
      Array.from(ipSet)
        .map((s) => (s.match(/\(([A-Z]+)\)$/) || [])[1])
        .filter(Boolean),
    );

    const riskFlags = [];
    if (isQuotaEvt) {
      riskFlags.push("DAILY_QUOTA_CAP");
    } else {
      if (burst10m >= 4) riskFlags.push(`RAPID_BURST_10M(${burst10m})`);
      if (minGapSec !== null && minGapSec <= 15) riskFlags.push(`BOT_INTERVAL(${minGapSec}s)`);
    }
    if (ipSet.size >= 3) riskFlags.push(`MULTI_IP(${ipSet.size})`);
    if (countries.size >= 2) riskFlags.push(`MULTI_COUNTRY(${Array.from(countries).join("/")})`);
    if (info.isCreatorSelf) riskFlags.push("CREATOR_PREVIEW");

    const entry = {
      status: info.status === "DELIVERED" ? "DELIVERED" : "BLOCKED",
      at: nowIso,
      item: itemKey,
      userId: String(info.userId || ""),
      userName: String(info.userName || sameUid[0]?.userName || ""),
      userEmail: String(info.userEmail || sameUid[0]?.userEmail || ""),
      detailEn: String(info.detailEn || ""),
      deliveredUrl: String(info.deliveredUrl || ""),
      ipTag: String(info.ipTag || "127.0.0.1 (LOCAL)"),
      isCreatorSelf: Boolean(info.isCreatorSelf),
      uidHits,
      burst10m,
      minGapSec,
      riskFlags,
    };

    list.unshift(entry);
    if (list.length > RECENT_UI_LIMIT) list.length = RECENT_UI_LIMIT;
    await env.GATE_KV.put(KV_RECENT_FEED_KEY, JSON.stringify(list));
  } catch (e) {
    console.error("Failed to record recent feed event:", e);
  }
}

async function getRecentFeedEvents(env, creatorUid = "") {
  if (!env.GATE_KV) return [];
  const raw = (await env.GATE_KV.get(KV_RECENT_FEED_KEY, "json")) || [];
  return normalizeRecentFeedList(raw, creatorUid);
}

async function syncPatreonCampaignAndTiers(accessToken, userAgent) {
  const campUrl = new URL("https://www.patreon.com/api/oauth2/v2/campaigns");
  campUrl.searchParams.set("include", "tiers,creator");
  campUrl.searchParams.set("fields[campaign]", "name,url,currency,patron_count,vanity");
  campUrl.searchParams.set("fields[tier]", "title,amount_cents,published,patron_count");

  const resp = await fetch(campUrl.toString(), {
    headers: { Authorization: `Bearer ${accessToken}`, "User-Agent": userAgent },
  });
  if (!resp.ok) return null;
  const data = await resp.json();
  const camp = Array.isArray(data?.data) ? data.data[0] : null;
  if (!camp) return null;

  const currency = camp.attributes?.currency || "USD";
  const included = Array.isArray(data?.included) ? data.included : [];
  const tiers = included
    .filter((i) => i.type === "tier" && Number(i?.attributes?.amount_cents || 0) > 0)
    .map((t) => ({
      tierId: String(t.id),
      title: `${t.attributes?.title || "Tier"} (${(Number(t.attributes?.amount_cents || 0) / 100).toFixed(2)} ${currency})`,
      rawTitle: t.attributes?.title || "Tier",
      amountCents: Number(t.attributes?.amount_cents || 0),
      published: Boolean(t.attributes?.published),
    }))
    .sort((a, b) => a.amountCents - b.amountCents);

  return {
    campaignId: String(camp.id),
    creatorUserId: String(camp?.relationships?.creator?.data?.id || ""),
    campaignName: camp.attributes?.name || camp.attributes?.vanity || "Creator",
    campaignUrl: camp.attributes?.url || "https://www.patreon.com",
    tiers,
  };
}

// 前台 5 国语言通用卡片渲染器（支持客户端 0 刷新秒切语言，不会破坏单次 OAuth 回调页！）
function renderFrontPage(lang, pageTitle, viewSpec, { status = 200, extraHeaders = [] } = {}) {
  const safeDict = JSON.stringify({ langs: SUPPORTED_LANGS, dict: FRONT_I18N, spec: viewSpec, initLang: lang }).replace(
    /</g,
    "\\u003c",
  );
  const t = FRONT_I18N[lang] || FRONT_I18N.en;

  const headers = new Headers({
    "Content-Type": "text/html; charset=utf-8",
    "Cache-Control": "no-store, private",
    "X-Robots-Tag": "noindex, nofollow",
    "Content-Security-Policy":
      "default-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src https: data:; base-uri 'none'; form-action 'none'",
  });
  for (const [k, v] of extraHeaders) headers.append(k, v);

  const langOptionsHtml = SUPPORTED_LANGS.map(
    (l) => `<option value="${l.code}" ${l.code === lang ? "selected" : ""}>🌐 ${escapeHtml(l.label)}</option>`,
  ).join("");

  const html = `<!doctype html>
<html lang="${escapeHtml(lang)}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${escapeHtml(pageTitle)}</title>
  <style>
    :root { color-scheme: dark; }
    * { box-sizing: border-box; }
    body {
      font-family: "Microsoft YaHei", "PingFang SC", "Hiragino Sans", "Malgun Gothic", system-ui, -apple-system, sans-serif;
      background: radial-gradient(circle at top, #1e293b 0%, #0b1120 70%);
      color: #f8fafc;
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 100vh;
      margin: 0;
      padding: 24px;
    }
    .card {
      max-width: 660px;
      width: 100%;
      background: rgba(30, 41, 59, 0.94);
      border: 1px solid #334155;
      border-radius: 18px;
      padding: 28px 32px 32px;
      box-shadow: 0 24px 48px rgba(0, 0, 0, 0.45);
    }
    .card-top {
      display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 14px;
    }
    .lang-sel {
      background: #0f172a; color: #cbd5e1; border: 1px solid #475569; border-radius: 8px;
      padding: 5px 10px; font-size: 13px; cursor: pointer; font-family: inherit;
    }
    .badge {
      display: inline-block; font-size: 12px; font-weight: 700; letter-spacing: 0.04em;
      padding: 4px 10px; border-radius: 999px;
      background: rgba(249, 104, 84, 0.16); color: #ff8573; border: 1px solid rgba(249, 104, 84, 0.35);
    }
    .badge.ok { background: rgba(34, 197, 94, 0.16); color: #4ade80; border-color: rgba(34, 197, 94, 0.35); }
    .badge.deny { background: rgba(239, 68, 68, 0.16); color: #f87171; border-color: rgba(239, 68, 68, 0.35); }
    h1 { font-size: 22px; margin: 0 0 12px; line-height: 1.35; }
    p { color: #cbd5e1; line-height: 1.65; margin: 10px 0; font-size: 15px; }
    .reward-box {
      background: #0f172a; border: 1px solid #475569; border-radius: 12px;
      padding: 16px 18px; margin: 16px 0; word-break: break-all;
    }
    .reward-title { font-weight: 700; color: #f8fafc; margin-bottom: 8px; font-size: 15px; }
    .kv { margin: 6px 0; font-size: 14px; color: #cbd5e1; }
    .kv a { color: #38bdf8; font-weight: 600; text-decoration: none; }
    .kv a:hover { text-decoration: underline; }
    code {
      background: rgba(56, 189, 248, 0.14); color: #38bdf8;
      padding: 2px 8px; border-radius: 6px; font-size: 15px; font-weight: 700;
    }
    .btn {
      display: inline-flex; align-items: center; justify-content: center;
      background: #f96854; color: #ffffff; text-decoration: none; border: none; cursor: pointer;
      font-weight: 700; font-size: 15px; padding: 12px 22px; border-radius: 10px; margin-top: 12px;
    }
    .btn:hover { filter: brightness(1.08); }
    .btn.secondary { background: #334155; color: #e2e8f0; margin-left: 8px; }
    .custom-perk-box {
      margin-top: 12px; padding: 13px 15px; border-radius: 10px;
      background: rgba(251, 191, 36, 0.08); border: 1px solid rgba(251, 191, 36, 0.38);
    }
    .custom-perk-head { font-weight: 700; color: #fde68a; font-size: 14px; margin-bottom: 6px; }
    .custom-perk-body {
      color: #f1f5f9; font-size: 13.8px; line-height: 1.68; white-space: pre-wrap; word-break: break-word;
    }
    .custom-perk-body a { color: #38bdf8; font-weight: 600; text-decoration: underline; }
    .copy-mini {
      background: #1e293b; color: #cbd5e1; border: 1px solid #475569; border-radius: 5px;
      padding: 1px 7px; font-size: 11.5px; cursor: pointer; margin-left: 6px; vertical-align: middle; font-family: inherit;
    }
    .copy-mini:hover { border-color: #38bdf8; color: #fff; }
    .mod-search {
      width: 100%; background: #0f172a; border: 1px solid #38bdf8; color: #f8fafc;
      border-radius: 10px; padding: 10px 14px; font-size: 14px; margin: 12px 0 4px; font-family: inherit;
    }
    .mod-search:focus { outline: none; box-shadow: 0 0 0 2px rgba(56, 189, 248, 0.25); }
    .r2-scroll-list { max-height: 410px; overflow-y: auto; padding-right: 4px; }
    .new-pill {
      display: inline-block; background: rgba(34, 197, 94, 0.2); color: #4ade80;
      border: 1px solid rgba(34, 197, 94, 0.4); border-radius: 5px; font-size: 10.5px;
      font-weight: 800; padding: 1px 6px; margin-left: 6px; vertical-align: middle;
    }
    .folder-tag {
      display: inline-block; background: rgba(251, 191, 36, 0.14); color: #fde68a;
      border: 1px solid rgba(251, 191, 36, 0.3); border-radius: 5px; font-size: 11px;
      font-weight: 700; padding: 1px 6px; margin-right: 6px;
    }
    .dl-prep-box {
      background: rgba(14, 165, 233, 0.12); border: 1px solid rgba(56, 189, 248, 0.45);
      border-radius: 11px; padding: 11px 14px; margin: 12px 0;
    }
    .dl-prep-bar {
      width: 100%; height: 6px; background: #0f172a; border-radius: 999px; overflow: hidden; margin-top: 8px;
    }
    .dl-prep-fill {
      height: 100%; width: 0%; background: linear-gradient(90deg, #38bdf8, #22c55e);
      transition: width 1s linear;
    }
    .meta {
      font-size: 12.5px; color: #94a3b8; margin-top: 22px; border-top: 1px solid #334155;
      padding-top: 14px; line-height: 1.6;
    }
  </style>
</head>
<body>
  <div class="card">
    <div class="card-top">
      <span id="uiBadge" class="badge ${escapeHtml(viewSpec.badgeStyle || "")}">${escapeHtml(t[viewSpec.badgeKey] || "PATREON")}</span>
      <select id="langSelect" class="lang-sel" onchange="switchFrontLang(this.value)">${langOptionsHtml}</select>
    </div>
    <div id="cardContent"></div>
  </div>
  <script>
    const DATA = ${safeDict};
    function esc(s) {
      return String(s ?? "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
    }
    function fmt(tpl, vars) {
      return String(tpl || "").replace(/\\{(\\w+)\\}/g, (_, k) => String((vars && vars[k]) ?? ""));
    }
    function linkifyEsc(raw) {
      return esc(raw).replace(/https?:\\/\\/[^\\s<>"']+/g, (u) => \`<a href="\${u}" target="_blank" rel="noopener noreferrer">\${u}</a>\`);
    }
    function copyInline(btn) {
      const val = decodeURIComponent(btn.getAttribute("data-copy") || "");
      const cur = document.getElementById("langSelect").value;
      const t = DATA.dict[cur] || DATA.dict.en;
      navigator.clipboard.writeText(val).then(() => {
        const old = btn.textContent;
        btn.textContent = t.copied_short || "Copied!";
        setTimeout(() => { btn.textContent = old; }, 1400);
      });
    }
    let frontModQuery = "";
    let activeDlTimer = null;
    function startModDownload(ev, btn) {
      if (ev && (ev.ctrlKey || ev.metaKey || ev.shiftKey || (typeof ev.button === "number" && ev.button !== 0))) return true;
      if (ev) ev.preventDefault();
      if (btn.getAttribute("data-busy") === "1") return false;
      const url = btn.getAttribute("href");
      const fileName = decodeURIComponent(btn.getAttribute("data-fn") || "");
      const cur = document.getElementById("langSelect").value;
      const t = DATA.dict[cur] || DATA.dict.en;
      const origLabel = btn.textContent;
      btn.setAttribute("data-busy", "1");
      btn.style.opacity = "0.85";
      btn.style.pointerEvents = "none";
      btn.style.background = "#d97706";

      const banner = document.getElementById("dlPrepBanner");
      const bannerTxt = document.getElementById("dlPrepTxt");
      const bannerFill = document.getElementById("dlPrepFill");
      if (banner) banner.style.display = "block";
      if (bannerFill) bannerFill.style.background = "";
      if (activeDlTimer) clearInterval(activeDlTimer);

      // Start the REAL GET download IMMEDIATELY at t=0s in a hidden iframe so zero time is wasted!
      // Read any 403/429 error directly in-place without sending a 2nd request or kicking the user off their MOD list!
      const dlFrame = document.createElement("iframe");
      dlFrame.style.display = "none";
      dlFrame.onload = () => {
        try {
          const doc = dlFrame.contentDocument;
          if (doc && doc.getElementById("uiBadge")) {
            if (activeDlTimer) { clearInterval(activeDlTimer); activeDlTimer = null; }
            const errTitle = (doc.getElementById("uiTitle")?.textContent || "").trim();
            const errDesc = (doc.getElementById("uiDesc")?.textContent || "").trim();
            btn.removeAttribute("data-busy");
            btn.style.opacity = "";
            btn.style.pointerEvents = "";
            btn.style.background = "#dc2626";
            btn.textContent = "⛔ " + (errTitle || origLabel);
            if (banner) banner.style.display = "block";
            if (bannerFill) { bannerFill.style.width = "100%"; bannerFill.style.background = "#ef4444"; }
            if (bannerTxt) bannerTxt.textContent = "⛔ " + (errTitle ? (errTitle + " — " + errDesc) : errDesc);
            if (errTitle || errDesc) alert((errTitle ? ("⛔ " + errTitle + "\\n\\n") : "") + errDesc);
            try { dlFrame.remove(); } catch {}
          }
        } catch {}
      };
      dlFrame.src = url;
      document.body.appendChild(dlFrame);
      setTimeout(() => { try { dlFrame.remove(); } catch {} }, 120000);

      let secLeft = 5;
      const updateTick = () => {
        btn.textContent = fmt(t.btn_dl_prep || "⏳ {sec}s...", { sec: secLeft });
        if (bannerTxt) {
          bannerTxt.textContent = (fileName ? ("📦 " + fileName + " — ") : "") + fmt(t.dl_prep_banner || "Starting in {sec}s...", { sec: secLeft });
        }
        if (bannerFill) {
          bannerFill.style.width = Math.round(((5 - secLeft) / 5) * 100) + "%";
        }
      };
      updateTick();
      requestAnimationFrame(() => { if (bannerFill) bannerFill.style.width = "20%"; });

      activeDlTimer = setInterval(() => {
        secLeft--;
        if (secLeft > 0) {
          updateTick();
          if (bannerFill) bannerFill.style.width = Math.min(100, Math.round(((6 - secLeft) / 5) * 100)) + "%";
          return;
        }
        clearInterval(activeDlTimer);
        activeDlTimer = null;
        if (bannerFill) bannerFill.style.width = "100%";
        btn.style.background = "#16a34a";
        btn.textContent = t.btn_dl_started || "✅ Starting...";
        if (bannerTxt) {
          bannerTxt.textContent = (fileName ? ("📦 " + fileName + " — ") : "") + (t.dl_started_banner || "✅ Download started!");
        }
        setTimeout(() => {
          btn.removeAttribute("data-busy");
          btn.style.opacity = "";
          btn.style.pointerEvents = "";
          btn.style.background = "#0284c7";
          btn.textContent = origLabel;
        }, 2500);
      }, 1000);
      return false;
    }
    function onFrontModSearch(val) {
      frontModQuery = String(val || "");
      const cur = document.getElementById("langSelect").value;
      renderFront(cur, true);
    }
    function renderFront(lang, keepSearchFocus) {
      const t = DATA.dict[lang] || DATA.dict.en;
      const s = DATA.spec;
      document.documentElement.lang = lang;
      document.getElementById("uiBadge").textContent = t[s.badgeKey] || "";
      const box = document.getElementById("cardContent");

      if (s.view === "landing") {
        box.innerHTML = \`
          <h1>\${esc(s.customTitle)}</h1>
          \${s.customSubtitle ? \`<div class="reward-box" style="color:#cbd5e1;font-size:14.5px;line-height:1.65;white-space:pre-wrap">\${linkifyEsc(s.customSubtitle)}</div>\` : ""}
          <a class="btn" href="\${esc(s.loginHref)}">\${esc(t.btn_login)}</a>
          <div class="meta">\${esc(t.sec_notice)}</div>\`;
      } else if (s.view === "success") {
        const tierSummary = s.isCreatorPreview ? t.ok_creator_preview : s.tierNamesJoined;
        const totalR2Count = (s.rewards || []).reduce((acc, r) => acc + ((r.r2Downloads || []).length), 0);
        const q = frontModQuery.trim().toLowerCase();
        const searchBarHtml = totalR2Count >= 4
          ? \`<input type="text" id="frontModSearchInput" class="mod-search" placeholder="\${esc(t.r2_search_ph)}" value="\${esc(frontModQuery)}" oninput="onFrontModSearch(this.value)">\`
          : "";
        const cards = (s.rewards || []).map(r => {
          const allR2 = r.r2Downloads || [];
          const filteredR2 = q
            ? allR2.filter(d => d.name.toLowerCase().includes(q) || (d.folder || "").toLowerCase().includes(q))
            : allR2;
          const r2RowsHtml = filteredR2.map(d => \`
            <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;background:#162036;border:1px solid #2d3f63;border-radius:9px;padding:9px 12px;margin:7px 0">
              <div style="min-width:0;word-break:break-all">
                <div style="font-weight:700;color:#f8fafc;font-size:13.5px">
                  \${d.folder ? \`<span class="folder-tag">📁 \${esc(d.folder)}</span>\` : "📦 "}\${esc(d.name)}\${d.isNew ? \`<span class="new-pill">\${esc(t.r2_new_badge)}</span>\` : ""}
                </div>
                <div style="color:#94a3b8;font-size:12px;margin-top:2px">\${esc(d.sizeHuman)} · \${esc((d.uploaded || "").slice(0, 10))}</div>
              </div>
              <a class="btn" style="margin:0;padding:7px 14px;font-size:13px;white-space:nowrap;background:#0284c7" data-fn="\${encodeURIComponent(d.name)}" onclick="return startModDownload(event, this)" href="\${esc(d.url)}">\${esc(t.btn_dl_r2)}</a>
            </div>
          \`).join("");
          const r2BlockHtml = allR2.length > 0
            ? \`<div style="margin-bottom:10px">
                <div class="kv" style="font-weight:600;color:#7dd3fc">\${esc(fmt(t.label_r2_files, { count: allR2.length }))}</div>
                <div class="r2-scroll-list">\${r2RowsHtml || \`<div style="color:#64748b;font-size:13px;padding:8px 0">\${esc(t.r2_no_match)}</div>\`}</div>
                <div style="font-size:12px;color:#fbbf24;margin-top:6px">\${esc(fmt(t.r2_exp_hint, { mins: s.dlTtlMinutes || 15, ipNote: s.bindDlToIp ? t.r2_ip_bound_note : "" }))}</div>
              </div>\`
            : "";
          const extrasHtml = (r.extraLinks || []).filter(x => x && x.url).map(ex => \`
            <div class="kv">🔗 <strong>\${esc(ex.label || "Link")}：</strong> <a href="\${esc(ex.url)}" target="_blank" rel="noopener noreferrer">\${esc(ex.url)}</a>\${ex.code ? \` · <code>\${esc(ex.code)}</code><button type="button" class="copy-mini" data-copy="\${encodeURIComponent(ex.code)}" onclick="copyInline(this)">\${esc(t.btn_copy_short)}</button>\` : ""}</div>
          \`).join("");
          const customBoxHtml = r.customContent
            ? \`<div class="custom-perk-box">
                <div class="custom-perk-head">\${esc(r.customTitle || t.default_perk_title)}</div>
                <div class="custom-perk-body">\${linkifyEsc(r.customContent)}</div>
              </div>\`
            : "";
          return \`
          <div class="reward-box">
            <div class="reward-title">\${esc(r.tierName)}</div>
            \${r2BlockHtml}
            \${r.driveUrl ? \`<div class="kv">\${esc(t.label_drive_url)} <a href="\${esc(r.driveUrl)}" target="_blank" rel="noopener noreferrer">\${esc(r.driveUrl)}</a></div>\` : ""}
            \${r.extractCode ? \`<div class="kv">\${esc(t.label_extract_code)} <code>\${esc(r.extractCode)}</code><button type="button" class="copy-mini" data-copy="\${encodeURIComponent(r.extractCode)}" onclick="copyInline(this)">\${esc(t.btn_copy_short)}</button></div>\` : ""}
            \${extrasHtml}
            \${r.note ? \`<div class="kv" style="color:#94a3b8;font-size:13px;margin-top:8px">\${esc(r.note)}</div>\` : ""}
            \${customBoxHtml}
          </div>\`;
        }).join("");
        box.innerHTML = \`
          <h1>\${esc(fmt(t.ok_welcome, { name: s.userName }))}</h1>
          <p>\${esc(t.ok_verified_tier)} <strong>\${esc(tierSummary)}</strong></p>
          <div id="dlPrepBanner" class="dl-prep-box" style="display:none">
            <div id="dlPrepTxt" style="font-size:13.5px;font-weight:700;color:#7dd3fc"></div>
            <div class="dl-prep-bar"><div id="dlPrepFill" class="dl-prep-fill"></div></div>
          </div>
          \${searchBarHtml}
          \${cards}
          \${s.primaryDriveUrl ? \`<a class="btn" href="\${esc(s.primaryDriveUrl)}" target="_blank" rel="noopener noreferrer">\${esc(t.btn_open_drive)}</a>\` : ""}
          \${s.isCreatorPreview ? \`<a class="btn secondary" href="/admin">⚙️ \${esc(t.btn_admin_entry)}</a>\` : ""}
          <div class="meta">
            \${esc(fmt(t.bound_footer_1, { name: s.userName, uid: s.userId }))}\${s.userEmail ? " · " + esc(s.userEmail) : ""}<br>
            \${esc(t.bound_footer_2)}
          </div>\`;
        if (keepSearchFocus) {
          const inp = document.getElementById("frontModSearchInput");
          if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
        }
      } else if (s.view === "setup") {
        const row = (ok, txt) => \`<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 0;border-bottom:1px solid #1e293b;font-size:13.5px">
          <span style="color:\${ok ? '#cbd5e1' : '#fca5a5'}">\${esc(txt)}</span>
          <span class="badge \${ok ? 'ok' : 'deny'}" style="white-space:nowrap">\${ok ? '✅ ' + esc(t.setup_ok) : '❌ ' + esc(t.setup_missing)}</span>
        </div>\`;
        box.innerHTML = \`
          <h1>\${esc(t.setup_title)}</h1>
          <p>\${esc(t.setup_desc)}</p>
          <div class="reward-box">
            <div class="reward-title">\${esc(t.setup_cb_label)}</div>
            <div class="kv"><code>\${esc(s.callbackUrl)}</code><button type="button" class="copy-mini" data-copy="\${encodeURIComponent(s.callbackUrl)}" onclick="copyInline(this)">\${esc(t.btn_copy_short)}</button></div>
          </div>
          <div class="reward-box">
            \${row(s.hasKv, t.setup_kv_item)}
            \${row(s.hasR2, t.setup_r2_item)}
            \${row(s.hasClientId, t.setup_cid_item)}
            \${row(s.hasClientSecret, t.setup_csec_item)}
            \${row(s.hasOwnerRule, t.setup_owner_item)}
          </div>
          <a class="btn" href="/admin">\${esc(t.setup_btn_admin)}</a>\`;
      } else if (s.view === "denied") {
        const reasonTxt = fmt(t[s.reasonKey] || t.reason_inactive, s.reasonVars || {});
        box.innerHTML = \`
          <h1>\${esc(t.deny_title)}</h1>
          <p>\${esc(t.logged_in_as)} <strong>\${esc(s.userName)}</strong> (UID: <code>\${esc(s.userId)}</code>)</p>
          <p>\${esc(reasonTxt)}</p>
          <a class="btn" href="\${esc(s.campaignUrl)}" target="_blank" rel="noopener noreferrer">\${esc(t.btn_subscribe)}</a>
          <a class="btn secondary" href="/">\${esc(t.btn_back_home)}</a>\`;
      } else {
        const titleTxt = s.overrideTitle || t[s.titleKey] || "Notice";
        const descTxt = fmt(t[s.descKey] || "", s.descVars || {});
        box.innerHTML = \`
          <h1>\${esc(titleTxt)}</h1>
          <p>\${esc(descTxt)}</p>
          \${s.detailCode ? \`<p><code>\${esc(s.detailCode)}</code></p>\` : ""}
          \${s.backHref ? \`<a class="btn" href="\${esc(s.backHref)}">\${esc(t.btn_back_home)}</a>\` : ""}\`;
      }
    }
    function switchFrontLang(code) {
      renderFront(code);
    }
    renderFront(DATA.initLang);
  </script>
</body>
</html>`;
  return new Response(html, { status, headers });
}

// 管理后台登录页（5 国语言）
function renderAdminLoginGate(lang, mode = "login", extraInfo = {}, { status = 200, extraHeaders = [] } = {}) {
  const safeDict = JSON.stringify({ langs: SUPPORTED_LANGS, dict: ADMIN_I18N, mode, extraInfo, initLang: lang }).replace(
    /</g,
    "\\u003c",
  );
  const headers = new Headers({
    "Content-Type": "text/html; charset=utf-8",
    "Cache-Control": "no-store, private",
    "X-Robots-Tag": "noindex, nofollow",
  });
  for (const [k, v] of extraHeaders) headers.append(k, v);

  const langOptionsHtml = SUPPORTED_LANGS.map(
    (l) => `<option value="${l.code}" ${l.code === lang ? "selected" : ""}>🌐 ${escapeHtml(l.label)}</option>`,
  ).join("");

  const html = `<!doctype html>
<html lang="${escapeHtml(lang)}">
<head>
  <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Creator Admin</title>
  <style>
    :root { color-scheme: dark; } * { box-sizing: border-box; }
    body { font-family: "Microsoft YaHei", system-ui, sans-serif; background: radial-gradient(circle at top, #1e293b 0%, #0b1120 70%); color: #f8fafc; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; padding: 24px; }
    .card { max-width: 540px; width: 100%; background: rgba(30, 41, 59, 0.94); border: 1px solid #334155; border-radius: 18px; padding: 28px 32px; box-shadow: 0 24px 48px rgba(0,0,0,.45); }
    .top { display:flex; justify-content:space-between; align-items:center; margin-bottom:14px; }
    .lang-sel { background:#0f172a; color:#cbd5e1; border:1px solid #475569; border-radius:8px; padding:5px 10px; font-size:13px; cursor:pointer; }
    .badge { font-size:12px; font-weight:700; padding:4px 10px; border-radius:999px; background:rgba(56,189,248,.16); color:#38bdf8; border:1px solid rgba(56,189,248,.35); }
    .badge.deny { background:rgba(239,68,68,.16); color:#f87171; border-color:rgba(239,68,68,.35); }
    h1 { font-size:22px; margin:0 0 12px; } p { color:#cbd5e1; line-height:1.65; font-size:15px; }
    .btn { display:inline-flex; background:#f96854; color:#fff; text-decoration:none; font-weight:700; font-size:15px; padding:12px 22px; border-radius:10px; margin-top:12px; }
    .btn.secondary { background:#334155; color:#e2e8f0; margin-left:8px; }
    code { color:#38bdf8; font-weight:700; }
  </style>
</head>
<body>
  <div class="card">
    <div class="top">
      <span class="badge ${mode === "not_owner" ? "deny" : ""}">${mode === "not_owner" ? "403 FORBIDDEN" : "CREATOR ADMIN"}</span>
      <select class="lang-sel" onchange="switchLang(this.value)">${langOptionsHtml}</select>
    </div>
    <div id="box"></div>
  </div>
  <script>
    const D = ${safeDict};
    function esc(s){return String(s??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");}
    function render(lang){
      const t = D.dict[lang] || D.dict.en;
      const b = document.getElementById("box");
      if (D.mode === "not_owner") {
        b.innerHTML = \`<h1>\${esc(t.not_owner_title)}</h1>
          <p><strong>\${esc(D.extraInfo.name)}</strong> (UID: <code>\${esc(D.extraInfo.uid)}</code>)</p>
          <p>\${esc(t.not_owner_desc)}</p>
          <a class="btn" href="/">\${esc(t.back_front)}</a>\`;
      } else {
        b.innerHTML = \`<h1>\${esc(t.login_title)}</h1>
          <p>\${esc(t.login_desc)}</p>
          <a class="btn" href="/admin/login">\${esc(t.login_btn)}</a>
          <a class="btn secondary" href="/">\${esc(t.back_front)}</a>\`;
      }
    }
    function switchLang(c){
      render(c);
    }
    render(D.initLang);
  </script>
</body>
</html>`;
  return new Response(html, { status, headers });
}

// 创作者管理后台主面板（5 国语言 + 最近100条实时发链/拦截动态 + 90天独立纯英文存证库 & 连登机器人监控 & CSV 导出）
function renderAdminDashboard(origin, lang, adminUser, config, recentFeed, allDeliveries, r2Data) {
  const recent100Deliveries = allDeliveries.slice(0, RECENT_UI_LIMIT);
  const safeJson = JSON.stringify({
    origin,
    initLang: lang,
    langs: SUPPORTED_LANGS,
    dict: ADMIN_I18N,
    config,
    r2: r2Data,
    recentFeed: recentFeed.slice(0, RECENT_UI_LIMIT),
    totalStoredCount: allDeliveries.length,
    recentDeliveries: recent100Deliveries,
    csrfToken: adminUser.csrfToken,
    adminUser: { userId: adminUser.userId, userName: adminUser.userName },
  }).replace(/</g, "\\u003c");

  const langOptionsHtml = SUPPORTED_LANGS.map(
    (l) => `<option value="${l.code}" ${l.code === lang ? "selected" : ""}>🌐 ${escapeHtml(l.label)}</option>`,
  ).join("");

  const html = `<!doctype html>
<html lang="${escapeHtml(lang)}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Admin - ${escapeHtml(config.campaignName || "Patreon Gate")}</title>
  <style>
    :root { color-scheme: dark; }
    * { box-sizing: border-box; }
    body {
      font-family: "Microsoft YaHei", "PingFang SC", "Hiragino Sans", "Malgun Gothic", system-ui, -apple-system, sans-serif;
      background: #0b1120; color: #f8fafc; margin: 0; padding: 0 0 60px;
    }
    .topbar {
      background: rgba(15, 23, 42, 0.96); border-bottom: 1px solid #1e293b;
      padding: 14px 26px; display: flex; align-items: center; justify-content: space-between;
      flex-wrap: wrap; gap: 12px; position: sticky; top: 0; z-index: 20; backdrop-filter: blur(8px);
    }
    .topbar-title { font-size: 17px; font-weight: 700; display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
    .pill {
      font-size: 12px; padding: 3px 10px; border-radius: 999px;
      background: rgba(56, 189, 248, 0.15); color: #38bdf8; border: 1px solid rgba(56, 189, 248, 0.3);
    }
    .lang-sel {
      background: #0f172a; color: #e2e8f0; border: 1px solid #475569; border-radius: 8px;
      padding: 7px 10px; font-size: 13px; cursor: pointer; font-family: inherit;
    }
    .wrap { max-width: 1160px; margin: 24px auto; padding: 0 20px; }
    .section {
      background: #131c31; border: 1px solid #263554; border-radius: 16px;
      padding: 24px; margin-bottom: 22px;
    }
    .sec-head {
      display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 12px;
      margin-bottom: 16px; padding-bottom: 12px; border-bottom: 1px solid #1e293b;
    }
    h2 { font-size: 18px; margin: 0; }
    .sub { color: #94a3b8; font-size: 13px; margin-top: 5px; max-width: 820px; line-height: 1.55; }
    .stats-grid {
      display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 16px;
    }
    @media (max-width: 820px) { .stats-grid { grid-template-columns: repeat(2, 1fr); } }
    .stat-card {
      background: #0f172a; border: 1px solid #293856; border-radius: 12px; padding: 14px 16px;
    }
    .stat-num { font-size: 24px; font-weight: 800; color: #f8fafc; }
    .stat-num.warn { color: #fbbf24; }
    .stat-num.alert { color: #f87171; }
    .stat-lbl { font-size: 12.5px; color: #94a3b8; margin-top: 4px; }
    .item-card {
      background: #0f172a; border: 1px solid #334155; border-radius: 14px;
      padding: 20px; margin-bottom: 18px;
    }
    .row { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 12px; }
    @media (max-width: 720px) { .row { grid-template-columns: 1fr; } }
    label { display: block; font-size: 13px; color: #94a3b8; margin-bottom: 5px; font-weight: 600; }
    input[type="text"], input[type="url"], textarea {
      width: 100%; background: #1e293b; border: 1px solid #475569; color: #f8fafc;
      border-radius: 8px; padding: 9px 12px; font-size: 14px; font-family: inherit;
    }
    textarea { resize: vertical; line-height: 1.55; font-size: 13.5px; }
    input:focus, textarea:focus { outline: none; border-color: #38bdf8; }
    .perks-details {
      margin-top: 12px; background: rgba(15, 23, 42, 0.72); border: 1px dashed #3b4f78;
      border-radius: 10px; padding: 10px 14px;
    }
    .perks-details summary {
      cursor: pointer; font-size: 13px; font-weight: 700; color: #fde68a; user-select: none;
    }
    .extra-link-row {
      display: grid; grid-template-columns: 1.1fr 1.6fr 0.9fr auto; gap: 8px; margin-bottom: 8px; align-items: center;
    }
    @media (max-width: 720px) { .extra-link-row { grid-template-columns: 1fr; } }
    .tier-slot {
      background: #162036; border: 1px solid #2d3f63; border-radius: 10px;
      padding: 14px; margin-top: 10px;
    }
    .btn {
      display: inline-flex; align-items: center; gap: 6px;
      background: #f96854; color: #fff; border: none; border-radius: 9px;
      padding: 8px 15px; font-size: 13px; font-weight: 700; cursor: pointer; text-decoration: none;
    }
    .btn:hover { filter: brightness(1.08); }
    .btn.blue { background: #0284c7; }
    .btn.green { background: #16a34a; font-size: 14px; padding: 9px 20px; }
    .btn.ghost { background: #1e293b; color: #cbd5e1; border: 1px solid #334155; }
    .btn.danger { background: rgba(239, 68, 68, 0.18); color: #f87171; border: 1px solid rgba(239, 68, 68, 0.35); }
    .link-bar {
      background: #0b1120; border: 1px dashed #334155; border-radius: 8px;
      padding: 9px 12px; font-size: 12.5px; color: #94a3b8; display: flex;
      align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px; margin-bottom: 14px;
    }
    .link-bar code { color: #38bdf8; font-weight: 600; word-break: break-all; }
    table { width: 100%; border-collapse: collapse; font-size: 12.5px; }
    th, td { text-align: left; padding: 10px 8px; border-bottom: 1px solid #1e293b; vertical-align: top; }
    th { color: #94a3b8; font-weight: 700; white-space: nowrap; }
    .flag-badge {
      display: inline-block; padding: 2px 7px; border-radius: 5px; font-size: 11px; font-weight: 700; margin: 2px 4px 2px 0;
      background: rgba(239, 68, 68, 0.2); color: #fca5a5; border: 1px solid rgba(239, 68, 68, 0.4);
    }
    .flag-badge.preview {
      background: rgba(56, 189, 248, 0.16); color: #7dd3fc; border-color: rgba(56, 189, 248, 0.35);
    }
    .flag-badge.ok {
      background: rgba(34, 197, 94, 0.15); color: #86efac; border-color: rgba(34, 197, 94, 0.3);
    }
    .status-pill {
      display: inline-block; padding: 3px 9px; border-radius: 999px; font-size: 11.5px; font-weight: 700; white-space: nowrap;
    }
    .status-pill.ok { background: rgba(34, 197, 94, 0.16); color: #4ade80; border: 1px solid rgba(34, 197, 94, 0.35); }
    .status-pill.deny { background: rgba(239, 68, 68, 0.18); color: #f87171; border: 1px solid rgba(239, 68, 68, 0.4); }
    .tab-bar {
      display: flex; gap: 10px; flex-wrap: wrap; margin-bottom: 14px; border-bottom: 1px solid #1e293b; padding-bottom: 12px;
    }
    .tab-btn {
      background: #0f172a; color: #94a3b8; border: 1px solid #293856; border-radius: 10px;
      padding: 9px 16px; font-size: 13.5px; font-weight: 700; cursor: pointer; font-family: inherit;
      display: inline-flex; align-items: center; gap: 8px;
    }
    .tab-btn.active {
      background: rgba(56, 189, 248, 0.16); color: #f8fafc; border-color: #38bdf8;
    }
    .quota-bar-bg {
      width: 100%; height: 12px; background: #0f172a; border: 1px solid #293856;
      border-radius: 999px; overflow: hidden; margin: 4px 0 16px;
    }
    .quota-bar-fill {
      height: 100%; background: linear-gradient(90deg, #0ea5e9, #22c55e); transition: width 0.25s ease;
    }
    .quota-bar-fill.warn { background: linear-gradient(90deg, #f59e0b, #ef4444); }
    .folder-bar {
      display: flex; align-items: center; justify-content: space-between; gap: 10px;
      flex-wrap: wrap; margin-bottom: 12px; padding-bottom: 10px; border-bottom: 1px solid #1e293b;
    }
    .folder-tabs { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
    .folder-btn {
      background: #0f172a; color: #cbd5e1; border: 1px solid #293856; border-radius: 9px;
      padding: 7px 13px; font-size: 13px; font-weight: 700; cursor: pointer; font-family: inherit;
    }
    .folder-btn.active {
      background: rgba(251, 191, 36, 0.16); color: #fde68a; border-color: #fbbf24;
    }
    .dropzone {
      border: 2px dashed #38bdf8; background: rgba(14, 165, 233, 0.06); border-radius: 14px;
      padding: 18px; text-align: center; cursor: pointer; transition: background 0.15s; margin-bottom: 14px;
    }
    .dropzone.dragover { background: rgba(14, 165, 233, 0.16); border-color: #7dd3fc; }
    .target-pill {
      display: inline-block; background: rgba(251, 191, 36, 0.14); border: 1px solid rgba(251, 191, 36, 0.38);
      color: #fde68a; border-radius: 999px; padding: 3px 12px; font-size: 12.5px; font-weight: 700; margin-bottom: 8px;
    }
    .up-prog-wrap {
      display: none; background: #0f172a; border: 1px solid #334155; border-radius: 10px;
      padding: 12px 14px; margin-bottom: 14px;
    }
    .up-prog-bar {
      width: 100%; height: 9px; background: #1e293b; border-radius: 999px; overflow: hidden; margin-top: 8px;
    }
    .up-prog-fill { height: 100%; width: 0%; background: #38bdf8; transition: width 0.15s; }
    .r2-chip {
      display: inline-flex; align-items: center; gap: 6px; background: rgba(2, 132, 199, 0.18);
      border: 1px solid rgba(56, 189, 248, 0.4); color: #e0f2fe; border-radius: 8px;
      padding: 4px 10px; font-size: 12.5px; font-weight: 600; margin: 4px 6px 4px 0;
    }
    .r2-chip.folder {
      background: rgba(245, 158, 11, 0.16); border-color: rgba(251, 191, 36, 0.48); color: #fef08a;
    }
    .r2-chip button {
      background: none; border: none; color: #fca5a5; cursor: pointer; font-weight: 800; padding: 0 2px; font-size: 13px;
    }
    select.r2-picker {
      width: 100%; background: #1e293b; border: 1px solid #38bdf8; color: #f8fafc;
      border-radius: 8px; padding: 8px 10px; font-size: 13.5px; font-family: inherit; margin-top: 6px;
    }
    select.move-sel {
      background: #0f172a; color: #cbd5e1; border: 1px solid #334155; border-radius: 6px;
      padding: 3px 7px; font-size: 11.5px; font-family: inherit; margin-right: 4px; cursor: pointer;
    }
    input[type="number"] {
      width: 100%; background: #1e293b; border: 1px solid #475569; color: #f8fafc;
      border-radius: 8px; padding: 9px 12px; font-size: 14px; font-family: inherit;
    }
    .tab-cnt {
      background: rgba(15, 23, 42, 0.8); padding: 1px 8px; border-radius: 999px; font-size: 12px; color: #38bdf8;
    }
    #toast {
      position: fixed; bottom: 24px; right: 24px; padding: 12px 20px; border-radius: 10px;
      background: #16a34a; color: #fff; font-weight: 700; font-size: 14px;
      box-shadow: 0 12px 28px rgba(0,0,0,.5); display: none; z-index: 50;
    }
  </style>
</head>
<body>
  <div class="topbar">
    <div class="topbar-title">
      <span>⚙️ ${escapeHtml(config.campaignName || "Patreon")} <span id="navTitleTxt"></span></span>
      <span class="pill"><span id="creatorPillTxt"></span>: ${escapeHtml(adminUser.userName)} (#${escapeHtml(adminUser.userId)})</span>
    </div>
    <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
      <select id="adminLangSelect" class="lang-sel" onchange="switchAdminLang(this.value)">${langOptionsHtml}</select>
      <button class="btn green" id="btnSaveTop" onclick="saveAll()"></button>
      <a class="btn ghost" id="btnSyncTop" href="/admin/login"></a>
      <a class="btn ghost" id="btnPreviewTop" href="/" target="_blank"></a>
      <a class="btn ghost" id="btnLogoutTop" href="/admin/logout"></a>
    </div>
  </div>

  <div class="wrap">
    <div class="section">
      <div class="sec-head">
        <div>
          <h2 id="secR2Title"></h2>
          <div class="sub" id="secR2Sub"></div>
        </div>
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
          <label style="display:inline-flex;align-items:center;gap:7px;margin:0;padding:7px 12px;border-radius:9px;background:#0f172a;border:1px solid #334155;color:#fde68a;font-size:12.5px;font-weight:700;cursor:pointer">
            <input type="checkbox" id="allowR2OverageCheckbox" style="width:15px;height:15px;cursor:pointer" onchange="onToggleR2Overage(this.checked)">
            <span id="lblAllowR2Overage"></span>
          </label>
          <button type="button" class="btn ghost" id="btnRefreshR2" onclick="refreshR2List()"></button>
        </div>
      </div>

      <div class="stats-grid" id="r2QuotaStats"></div>
      <div class="quota-bar-bg"><div class="quota-bar-fill" id="r2QuotaBar" style="width:0%"></div></div>

      <div class="folder-bar">
        <div class="folder-tabs" id="r2FolderTabs"></div>
        <div id="r2FolderActions"></div>
      </div>

      <input type="file" id="r2FileInput" multiple style="display:none" onchange="handleR2FileSelect(this.files)">
      <div class="dropzone" id="r2Dropzone" onclick="document.getElementById('r2FileInput').click()"
        ondragover="event.preventDefault();this.classList.add('dragover')"
        ondragleave="this.classList.remove('dragover')"
        ondrop="event.preventDefault();this.classList.remove('dragover');handleR2FileSelect(event.dataTransfer.files)">
        <div class="target-pill" id="r2UploadTargetPill"></div>
        <div style="font-size:15px;font-weight:700;color:#e0f2fe" id="r2DropTitle"></div>
        <div style="font-size:12.5px;color:#94a3b8;margin-top:5px" id="r2DropSub"></div>
      </div>

      <div class="up-prog-wrap" id="r2ProgWrap">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px">
          <span style="font-size:13px;font-weight:600;color:#7dd3fc" id="r2ProgTxt"></span>
          <button type="button" class="btn danger" style="padding:4px 10px;font-size:12px" id="btnCancelUpload" onclick="cancelActiveUpload()"></button>
        </div>
        <div class="up-prog-bar"><div class="up-prog-fill" id="r2ProgFill"></div></div>
      </div>

      <div style="margin-bottom:12px">
        <input type="text" id="r2AdminSearch" oninput="renderR2FilesTable()" style="max-width:380px">
      </div>

      <div id="r2FilesContainer"></div>
    </div>

    <div class="section">
      <div class="sec-head">
        <div>
          <h2 id="secItemsTitle"></h2>
          <div class="sub" id="secItemsSub"></div>
        </div>
        <button class="btn blue" id="btnAddItem" onclick="addNewItem()"></button>
      </div>
      <div id="itemsContainer"></div>
    </div>

    <div class="section">
      <div class="sec-head">
        <div>
          <h2 id="secGateTitle"></h2>
          <div class="sub" id="secGateSub"></div>
        </div>
      </div>

      <!-- Full-Width Visual Blocked Accounts Manager (UID + Name + Email + Drag-Select!) -->
      <div style="background:#0f172a;border:1px solid #293856;border-radius:12px;padding:16px;margin-bottom:16px">
        <label id="lblBlockedUids" style="color:#f8fafc;font-size:14px;margin-bottom:10px"></label>
        <div style="display:grid;grid-template-columns:1.5fr 1fr;gap:10px;margin-bottom:12px">
          <select id="blockKnownPicker" class="r2-picker" style="margin-top:0;border-color:rgba(248,113,113,0.55)" onchange="onPickKnownUserToBlock(this)"></select>
          <div style="display:flex;gap:8px">
            <input type="text" id="banManualInput" onkeydown="if(event.key==='Enter'){event.preventDefault();addManualBlock();}">
            <button type="button" class="btn danger" id="btnAddBan" style="white-space:nowrap" onclick="addManualBlock()"></button>
          </div>
        </div>
        <div id="blockedListToolbar" style="display:none;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;padding:8px 10px;background:#162036;border-radius:9px;margin-bottom:8px">
          <label style="display:inline-flex;align-items:center;gap:8px;margin:0;color:#e2e8f0;cursor:pointer;font-size:13px">
            <input type="checkbox" id="banSelAllCb" style="width:16px;height:16px" onchange="toggleSelectAllBanned(this.checked)">
            <span id="banSelAllTxt"></span>
            <span class="status-pill deny" id="banTotalPill" style="margin-left:4px">0</span>
          </label>
          <button type="button" class="btn blue" id="btnBatchUnban" style="padding:5px 13px;font-size:12.5px" onclick="batchUnblockSelected()"></button>
        </div>
        <div id="blockedCardsList" style="user-select:none"></div>
      </div>

      <!-- Side-by-side R2 Link Expiry + 24h Anti-Scraping Cap -->
      <div class="row">
        <div>
          <label id="lblDlTtl"></label>
          <input type="number" id="dlTtlInput" min="3" max="1440" value="15">
        </div>
        <div>
          <label id="lblDailyLimit" style="color:#7dd3fc"></label>
          <input type="number" id="dailyLimitInput" min="0" max="500" value="20">
        </div>
      </div>

      <div class="row" style="margin-top:10px">
        <div>
          <label style="display:flex;align-items:center;gap:8px;cursor:pointer;color:#4ade80;margin:0">
            <input type="checkbox" id="bindIpCheckbox" style="width:18px;height:18px" checked>
            <span id="lblBindIp"></span>
          </label>
        </div>
        <div>
          <label style="display:flex;align-items:center;gap:8px;cursor:pointer;color:#e2e8f0;margin:0">
            <input type="checkbox" id="allowTrialCheckbox" style="width:18px;height:18px">
            <span id="lblAllowTrial"></span>
          </label>
        </div>
      </div>
      <div style="margin-top:16px">
        <button class="btn green" id="btnSaveGate" onclick="saveAll()"></button>
      </div>
    </div>

    <div class="section">
      <div class="sec-head">
        <div>
          <h2 id="secLogsTitle"></h2>
          <div class="sub" id="secLogsSub"></div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <a class="btn blue" id="btnExportCsv" href="/admin/api/export-csv"></a>
          <button class="btn ghost" id="btnClearLogs" onclick="clearLogs()"></button>
        </div>
      </div>

      <div class="stats-grid" id="statsGrid"></div>

      <div class="tab-bar">
        <button type="button" class="tab-btn active" id="tabBtnRecent" onclick="switchLogTab('recent')">
          <span id="tabRecentTxt"></span> <span class="tab-cnt" id="tabRecentCnt">0</span>
        </button>
        <button type="button" class="tab-btn" id="tabBtnProofs" onclick="switchLogTab('proofs')">
          <span id="tabProofsTxt"></span> <span class="tab-cnt" id="tabProofsCnt">0</span>
        </button>
      </div>

      <div style="margin-bottom:14px">
        <input type="text" id="logSearchInput" oninput="renderLogs()" style="max-width:420px">
      </div>

      <div id="logsContainer"></div>
    </div>
  </div>

  <div id="toast"></div>

  <script>
    const STATE = ${safeJson};
    let curLang = STATE.initLang;
    let cfg = STATE.config;
    let feedLogs = STATE.recentFeed || [];
    let logs = STATE.recentDeliveries || [];
    let activeLogTab = "recent";
    let r2State = STATE.r2 || { quotaBytes: 10000000000, usedBytes: 0, remainingBytes: 10000000000, folders: [], files: [] };
    let activeR2Folder = "__ALL__"; // "__ALL__", "__ROOT__", or folder name
    let uploadAbortCtrl = null;
    const openPerksSet = new Set();

    function onPerksToggle(itemKey, tierId, isOpen) {
      const k = itemKey + ":" + tierId;
      if (isOpen) openPerksSet.add(k);
      else openPerksSet.delete(k);
    }

    function T() { return STATE.dict[curLang] || STATE.dict.en; }
    function esc(s) { return String(s ?? "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;"); }
    function formatIpHtml(ipStr) {
      const s = String(ipStr || "-").trim();
      if (!s.includes(":") || s.length <= 22) {
        return '<span style="white-space:nowrap;font-family:ui-monospace,Consolas,monospace;font-size:11.5px">' + esc(s) + '</span>';
      }
      const parts = s.split(":");
      const splitAt = parts.length > 4 ? 4 : Math.max(1, Math.ceil((parts.length - 1) / 2));
      const line1 = parts.slice(0, splitAt).join(":") + ":";
      const line2 = parts.slice(splitAt).join(":");
      return '<div style="white-space:nowrap;line-height:1.38;font-family:ui-monospace,Consolas,monospace;font-size:11.5px">' + esc(line1) + '<br>' + esc(line2) + '</div>';
    }

    function showToast(msg, isErr = false) {
      const el = document.getElementById("toast");
      el.textContent = msg;
      el.style.background = isErr ? "#dc2626" : "#16a34a";
      el.style.display = "block";
      clearTimeout(window._toastTimer);
      window._toastTimer = setTimeout(() => { el.style.display = "none"; }, 2800);
    }

    function copyText(txt) {
      navigator.clipboard.writeText(txt).then(() => showToast(T().toast_copied));
    }

    function switchAdminLang(code) {
      syncDomToState();
      curLang = code;
      document.documentElement.lang = code;
      applyStaticLabels();
      renderR2Section();
      renderItems();
      renderBlocklistManager();
      renderStats();
      renderLogs();
    }

    function setSub(id, txt) {
      const el = document.getElementById(id);
      if (!el) return;
      el.textContent = txt || "";
      el.style.display = txt ? "block" : "none";
    }

    function applyStaticLabels() {
      const t = T();
      document.getElementById("navTitleTxt").textContent = t.nav_title;
      document.getElementById("creatorPillTxt").textContent = t.creator_pill;
      document.getElementById("btnSaveTop").textContent = t.btn_save_all;
      document.getElementById("btnSaveGate").textContent = t.btn_save_all;
      document.getElementById("btnSyncTop").textContent = t.btn_sync_tiers;
      document.getElementById("btnPreviewTop").textContent = t.btn_preview_front;
      document.getElementById("btnLogoutTop").textContent = t.btn_logout;
      document.getElementById("secR2Title").textContent = t.sec_r2_title;
      setSub("secR2Sub", t.sec_r2_sub);
      document.getElementById("lblAllowR2Overage").textContent = t.lbl_allow_r2_overage;
      document.getElementById("btnRefreshR2").textContent = t.r2_btn_refresh;
      document.getElementById("r2DropTitle").textContent = t.r2_drop_title;
      document.getElementById("r2DropSub").textContent = t.r2_drop_sub;
      document.getElementById("r2AdminSearch").placeholder = t.r2_filter_ph;
      document.getElementById("btnCancelUpload").textContent = t.r2_btn_cancel_up;
      document.getElementById("lblDailyLimit").textContent = t.lbl_daily_limit;
      document.getElementById("lblDlTtl").textContent = t.lbl_dl_ttl;
      document.getElementById("lblBindIp").textContent = t.lbl_bind_ip;
      document.getElementById("secItemsTitle").textContent = t.sec_items_title;
      setSub("secItemsSub", t.sec_items_sub);
      document.getElementById("btnAddItem").textContent = t.btn_add_item;
      document.getElementById("secGateTitle").textContent = t.sec_gate_title;
      setSub("secGateSub", t.sec_gate_sub);
      document.getElementById("lblBlockedUids").textContent = t.lbl_blocked_uids;
      document.getElementById("banManualInput").placeholder = t.ban_manual_ph;
      document.getElementById("btnAddBan").textContent = t.ban_btn_add;
      document.getElementById("banSelAllTxt").textContent = t.ban_sel_all;
      document.getElementById("lblAllowTrial").textContent = t.lbl_allow_trial;
      document.getElementById("secLogsTitle").textContent = t.sec_logs_title;
      setSub("secLogsSub", t.sec_logs_sub);
      document.getElementById("tabRecentTxt").textContent = t.tab_recent100;
      document.getElementById("tabProofsTxt").textContent = t.tab_proof90d;
      document.getElementById("btnExportCsv").textContent = t.btn_export_csv;
      document.getElementById("btnClearLogs").textContent = t.btn_clear_logs;
      document.getElementById("logSearchInput").placeholder = t.search_placeholder;
    }

    function switchLogTab(tab) {
      activeLogTab = tab === "proofs" ? "proofs" : "recent";
      document.getElementById("tabBtnRecent").classList.toggle("active", activeLogTab === "recent");
      document.getElementById("tabBtnProofs").classList.toggle("active", activeLogTab === "proofs");
      renderLogs();
    }

    function renderStats() {
      const t = T();
      const feedOk = feedLogs.filter(x => x.status === "DELIVERED").length;
      const feedDeny = feedLogs.length - feedOk;

      const burstUids = new Set();
      const multiIpUids = new Set();
      logs.forEach(l => {
        if (l.risk_flags?.includes("CREATOR_PREVIEW")) return;
        if (Number(l.max_burst_10m || 1) >= 4 || (l.min_interval_sec !== null && l.min_interval_sec <= 15)) burstUids.add(String(l.patreon_user_id));
        if ((l.ip_history || []).length >= 3 || l.risk_flags?.some(f => f.startsWith("MULTI_COUNTRY"))) multiIpUids.add(String(l.patreon_user_id));
      });
      feedLogs.forEach(f => {
        if (f.isCreatorSelf || f.riskFlags?.includes("CREATOR_PREVIEW")) return;
        if (Number(f.burst10m || 1) >= 4 || (f.minGapSec !== null && f.minGapSec <= 15)) burstUids.add(String(f.userId));
        if (f.riskFlags?.some(fl => fl.startsWith("MULTI_IP") || fl.startsWith("MULTI_COUNTRY"))) multiIpUids.add(String(f.userId));
      });

      document.getElementById("tabRecentCnt").textContent = feedLogs.length;
      document.getElementById("tabProofsCnt").textContent = STATE.totalStoredCount;

      document.getElementById("statsGrid").innerHTML = \`
        <div class="stat-card"><div class="stat-num"><span style="color:#4ade80">\${feedOk}</span> <span style="color:#64748b;font-weight:400">/</span> <span style="color:\${feedDeny > 0 ? '#f87171' : '#94a3b8'}">\${feedDeny}</span></div><div class="stat-lbl">\${esc(t.stat_recent100)}</div></div>
        <div class="stat-card"><div class="stat-num">\${STATE.totalStoredCount}</div><div class="stat-lbl">\${esc(t.stat_total)}</div></div>
        <div class="stat-card"><div class="stat-num \${burstUids.size > 0 ? 'alert' : ''}">\${burstUids.size}</div><div class="stat-lbl">\${esc(t.stat_burst)}</div></div>
        <div class="stat-card"><div class="stat-num \${multiIpUids.size > 0 ? 'warn' : ''}">\${multiIpUids.size}</div><div class="stat-lbl">\${esc(t.stat_multi_ip)}</div></div>
      \`;
    }

    function fmtBytes(b) {
      const n = Number(b || 0);
      if (n >= 1e9) return (n / 1e9).toFixed(2) + " GB";
      if (n >= 1e6) return (n / 1e6).toFixed(1) + " MB";
      if (n >= 1e3) return (n / 1e3).toFixed(1) + " KB";
      return n + " B";
    }

    function fmtTpl(tpl, vars) {
      return String(tpl || "").replace(/\\{(\\w+)\\}/g, (_, k) => String((vars && vars[k]) ?? ""));
    }

    function getAllKnownFolders() {
      const s = new Set([...(cfg.r2Folders || []), ...(r2State.folders || [])]);
      (r2State.files || []).forEach(f => { if (f.folder) s.add(f.folder); });
      return Array.from(s).filter(Boolean).sort((a, b) => a.localeCompare(b));
    }

    function countFilesInFolder(folderName) {
      return (r2State.files || []).filter(f => f.folder === folderName).length;
    }

    function findBoundTiersForFile(f) {
      const hits = [];
      for (const [ik, pack] of Object.entries(cfg.items || {})) {
        for (const tr of pack?.tiers || []) {
          const byFile = Array.isArray(tr.r2Files) && tr.r2Files.includes(f.key);
          const byFolder = Boolean(f.folder) && Array.isArray(tr.r2Folders) && tr.r2Folders.includes(f.folder);
          if (byFile || byFolder) {
            hits.push(ik + " / " + (tr.tierName || tr.tierId) + (byFolder ? " [📁]" : ""));
          }
        }
      }
      return hits;
    }

    function switchR2Folder(f) {
      activeR2Folder = f;
      renderR2Section();
    }

    async function promptCreateFolder() {
      const raw = prompt(T().r2_prompt_folder);
      if (!raw) return;
      syncDomToState();
      const resp = await fetch("/admin/api/r2/create-folder", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": STATE.csrfToken },
        body: JSON.stringify({ folder: raw }),
      });
      const res = await resp.json().catch(() => ({}));
      if (resp.ok && res.ok) {
        cfg.r2Folders = res.r2Folders || [];
        r2State = res.r2;
        activeR2Folder = res.folder;
        renderR2Section();
        renderItems();
      } else {
        showToast("Error: " + (res.error || resp.status), true);
      }
    }

    async function deleteActiveFolder() {
      if (activeR2Folder === "__ALL__" || activeR2Folder === "__ROOT__") return;
      const t = T();
      const cnt = countFilesInFolder(activeR2Folder);
      const msg = cnt > 0
        ? fmtTpl(t.r2_confirm_del_folder_files, { folder: activeR2Folder, count: cnt })
        : fmtTpl(t.r2_confirm_del_folder_empty, { folder: activeR2Folder });
      if (!confirm(msg)) return;
      syncDomToState();
      const resp = await fetch("/admin/api/r2/delete-folder", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": STATE.csrfToken },
        body: JSON.stringify({ folder: activeR2Folder }),
      });
      const res = await resp.json().catch(() => ({}));
      if (resp.ok && res.ok) {
        cfg = res.config;
        r2State = res.r2;
        activeR2Folder = "__ALL__";
        renderR2Section();
        renderItems();
      } else {
        showToast("Error: " + (res.error || resp.status), true);
      }
    }

    async function moveR2File(sel, fromKey) {
      const val = sel.value;
      sel.value = "";
      if (val === "") return;
      const toFolder = val === "__ROOT__" ? "" : val;
      syncDomToState();
      const resp = await fetch("/admin/api/r2/move", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": STATE.csrfToken },
        body: JSON.stringify({ fromKey, toFolder }),
      });
      const res = await resp.json().catch(() => ({}));
      if (resp.ok && res.ok) {
        cfg = res.config;
        r2State = res.r2;
        showToast(fmtTpl(T().r2_moved_toast, { dest: toFolder ? ("📁 " + toFolder + "/") : T().r2_tab_root }));
        renderR2Section();
        renderItems();
      } else {
        showToast("Move error: " + (res.error || resp.status), true);
      }
    }

    function renderR2Section() {
      const t = T();
      const quota = r2State.quotaBytes || 10000000000;
      const used = r2State.usedBytes || 0;
      const overageOn = Boolean(cfg.allowR2Overage);
      const rem = Math.max(0, quota - used);
      const pct = Math.min(100, (used / quota) * 100);
      const estModsLeft = Math.floor(rem / (80 * 1000 * 1000));
      const overBytes = Math.max(0, used - quota);
      const estMonthlyUsd = overBytes > 0 ? (Math.ceil(overBytes / 1000000000) * 0.015).toFixed(2) : "0.00";
      const allFiles = r2State.files || [];
      const folders = getAllKnownFolders();

      if (activeR2Folder !== "__ALL__" && activeR2Folder !== "__ROOT__" && !folders.includes(activeR2Folder)) {
        activeR2Folder = "__ALL__";
      }

      const card2Html = overageOn && overBytes > 0
        ? \`<div class="stat-card">
            <div class="stat-num" style="color:#fbbf24">~$\${estMonthlyUsd}<span style="font-size:13px;color:#94a3b8;font-weight:500">/mo</span></div>
            <div class="stat-lbl">\${esc(t.r2_overage_fee_label)}</div>
          </div>\`
        : \`<div class="stat-card">
            <div class="stat-num \${!overageOn && pct >= 90 ? 'alert' : !overageOn && pct >= 75 ? 'warn' : ''}" style="\${overageOn || pct < 75 ? 'color:#4ade80' : ''}">\${fmtBytes(rem)}</div>
            <div class="stat-lbl">\${esc(t.r2_free_label)}</div>
          </div>\`;

      const card4Html = overageOn
        ? \`<div class="stat-card">
            <div class="stat-num" style="color:#38bdf8">∞</div>
            <div class="stat-lbl">\${esc(t.r2_overage_unl_label)}</div>
          </div>\`
        : \`<div class="stat-card">
            <div class="stat-num" style="color:#38bdf8">~\${estModsLeft}</div>
            <div class="stat-lbl">\${esc(t.r2_est_label)}</div>
          </div>\`;

      document.getElementById("r2QuotaStats").innerHTML = \`
        <div class="stat-card">
          <div class="stat-num">\${fmtBytes(used)} <span style="font-size:13px;color:#94a3b8;font-weight:500">(\${overBytes > 0 ? '+' + fmtBytes(overBytes) : pct.toFixed(1) + '%'})</span></div>
          <div class="stat-lbl">\${esc(t.r2_used_label)}</div>
        </div>
        \${card2Html}
        <div class="stat-card">
          <div class="stat-num">\${allFiles.length}</div>
          <div class="stat-lbl">\${esc(t.r2_count_label)}</div>
        </div>
        \${card4Html}
      \`;

      const bar = document.getElementById("r2QuotaBar");
      bar.style.width = pct.toFixed(2) + "%";
      bar.classList.toggle("warn", !overageOn && pct >= 80);

      const rootCnt = allFiles.filter(f => !f.folder).length;
      const folderBtnsHtml = [
        \`<button type="button" class="folder-btn \${activeR2Folder === '__ALL__' ? 'active' : ''}" onclick="switchR2Folder('__ALL__')">\${esc(t.r2_tab_all)} (\${allFiles.length})</button>\`,
        \`<button type="button" class="folder-btn \${activeR2Folder === '__ROOT__' ? 'active' : ''}" onclick="switchR2Folder('__ROOT__')">\${esc(t.r2_tab_root)} (\${rootCnt})</button>\`,
        ...folders.map(fd => {
          const cnt = countFilesInFolder(fd);
          return \`<button type="button" class="folder-btn \${activeR2Folder === fd ? 'active' : ''}" data-fd="\${encodeURIComponent(fd)}" onclick="switchR2Folder(decodeURIComponent(this.getAttribute('data-fd')))">📁 \${esc(fd)} (\${cnt})</button>\`;
        }),
        \`<button type="button" class="btn blue" style="padding:6px 12px;font-size:12.5px" onclick="promptCreateFolder()">\${esc(t.r2_btn_new_folder)}</button>\`,
      ].join("");
      document.getElementById("r2FolderTabs").innerHTML = folderBtnsHtml;

      document.getElementById("r2FolderActions").innerHTML =
        (activeR2Folder !== "__ALL__" && activeR2Folder !== "__ROOT__")
          ? \`<button type="button" class="btn danger" style="padding:6px 11px;font-size:12px" onclick="deleteActiveFolder()">\${esc(fmtTpl(t.r2_btn_del_folder, { folder: activeR2Folder }))}</button>\`
          : "";

      const isTargetFolder = activeR2Folder !== "__ALL__" && activeR2Folder !== "__ROOT__";
      const targetTxt = isTargetFolder ? ("📁 " + activeR2Folder + "/") : t.r2_target_root;
      document.getElementById("r2UploadTargetPill").textContent = fmtTpl(t.r2_upload_target, { target: targetTxt });

      renderR2FilesTable();
    }

    function renderR2FilesTable() {
      const t = T();
      const box = document.getElementById("r2FilesContainer");
      const allFiles = r2State.files || [];
      const folders = getAllKnownFolders();
      const q = (document.getElementById("r2AdminSearch").value || "").trim().toLowerCase();

      const filtered = allFiles.filter(f => {
        if (activeR2Folder === "__ROOT__" && f.folder) return false;
        if (activeR2Folder !== "__ALL__" && activeR2Folder !== "__ROOT__" && f.folder !== activeR2Folder) return false;
        if (q && !f.key.toLowerCase().includes(q)) return false;
        return true;
      });

      if (filtered.length === 0) {
        box.innerHTML = \`<p style="color:#64748b;margin:0">\${esc(t.r2_no_files)}</p>\`;
        return;
      }

      box.innerHTML = \`
        <div style="overflow-x:auto;max-height:460px;overflow-y:auto">
          <table>
            <thead>
              <tr>
                <th>\${esc(t.r2_col_name)}</th>
                <th>\${esc(t.r2_col_folder)}</th>
                <th>\${esc(t.r2_col_size)}</th>
                <th>\${esc(t.r2_col_date)}</th>
                <th>\${esc(t.r2_col_bound)}</th>
                <th>\${esc(t.r2_col_act)}</th>
              </tr>
            </thead>
            <tbody>
              \${filtered.map((f) => {
                const bound = findBoundTiersForFile(f);
                const boundHtml = bound.length > 0
                  ? bound.map(b => \`<span class="status-pill ok" style="margin:2px 4px 2px 0;font-size:11px">\${esc(b)}</span>\`).join("")
                  : \`<span style="color:#64748b;font-size:12px">\${esc(t.r2_unbound)}</span>\`;
                const moveOpts = [
                  ...(f.folder ? [\`<option value="__ROOT__">\${esc(t.r2_move_root)}</option>\`] : []),
                  ...folders.filter(fd => fd !== f.folder).map(fd => \`<option value="\${esc(fd)}">📁 \${esc(fd)}/</option>\`),
                ].join("");
                const moveSelectHtml = moveOpts
                  ? \`<select class="move-sel" data-fk="\${encodeURIComponent(f.key)}" onchange="moveR2File(this, decodeURIComponent(this.getAttribute('data-fk')))">
                      <option value="">\${esc(t.r2_move_ph)}</option>
                      \${moveOpts}
                    </select>\`
                  : "";
                return \`<tr>
                  <td style="font-weight:700;color:#f8fafc;word-break:break-all">📦 \${esc(f.fileName || f.key)}</td>
                  <td style="white-space:nowrap">\${f.folder ? \`<span class="r2-chip folder" style="margin:0;padding:2px 8px;font-size:11.5px">📁 \${esc(f.folder)}</span>\` : \`<span style="color:#64748b;font-size:12px">-</span>\`}</td>
                  <td style="white-space:nowrap;color:#7dd3fc;font-weight:600">\${fmtBytes(f.size)}</td>
                  <td style="white-space:nowrap;color:#94a3b8">\${esc((f.uploaded || "").replace("T", " ").slice(0, 19))}</td>
                  <td>\${boundHtml}</td>
                  <td style="white-space:nowrap">
                    \${moveSelectHtml}
                    <a class="btn ghost" style="padding:4px 9px;font-size:11.5px;margin-right:4px" href="/admin/api/r2/test-dl?key=\${encodeURIComponent(f.key)}" target="_blank">\${esc(t.r2_btn_test_dl)}</a>
                    <button type="button" class="btn danger" style="padding:4px 9px;font-size:11.5px" data-r2key="\${encodeURIComponent(f.key)}" onclick="deleteR2File(decodeURIComponent(this.getAttribute('data-r2key')))">\${esc(t.r2_btn_del)}</button>
                  </td>
                </tr>\`;
              }).join("")}
            </tbody>
          </table>
        </div>\`;
    }

    async function refreshR2List() {
      syncDomToState();
      const resp = await fetch("/admin/api/r2/list", {
        method: "POST",
        headers: { "X-CSRF-Token": STATE.csrfToken },
      });
      const data = await resp.json().catch(() => null);
      if (resp.ok && data?.ok) {
        r2State = data.r2;
        renderR2Section();
        renderItems();
      }
    }

    function cancelActiveUpload() {
      if (uploadAbortCtrl) uploadAbortCtrl.abort();
    }

    async function handleR2FileSelect(fileList) {
      if (!fileList || fileList.length === 0) return;
      const queue = Array.from(fileList);
      document.getElementById("r2FileInput").value = "";

      const totalBatchBytes = queue.reduce((acc, f) => acc + (f.size || 0), 0);
      if (!cfg.allowR2Overage && (r2State.usedBytes || 0) + totalBatchBytes > 9850000000) {
        alert(String(curLang || "").startsWith("zh")
          ? "⛔ 免费额度保护拉闸 (9.85 GB)：本次上传将接近 10.00 GB 免费上限，已自动拦截以防产生账单！\\n\\n💡 如需继续扩容（每多存 10GB 仅 $0.15/月），请直接勾选右上角「允许超 10GB 付费扩容」开关；或删除部分旧版 MOD。"
          : "⛔ Free-Tier Kill Switch (9.85 GB): Uploading these files would approach the 10.00 GB free limit.\\n\\n💡 Check 'Allow >10 GB Paid Overage ($0.015/GB-mo)' at the top-right of R2 Storage to unlock unlimited capacity, or delete older MODs.");
        return;
      }

      syncDomToState();

      const targetPrefix = (activeR2Folder !== "__ALL__" && activeR2Folder !== "__ROOT__") ? (activeR2Folder + "/") : "";
      const CHUNK_SIZE = 15 * 1024 * 1024;
      const progWrap = document.getElementById("r2ProgWrap");
      const progTxt = document.getElementById("r2ProgTxt");
      const progFill = document.getElementById("r2ProgFill");
      progWrap.style.display = "block";

      for (const file of queue) {
        uploadAbortCtrl = new AbortController();
        const signal = uploadAbortCtrl.signal;
        const mime = file.type || "application/octet-stream";
        const destKey = targetPrefix + file.name;
        let activeMpu = null;

        try {
          const updateUi = (doneBytes) => {
            const pct = file.size > 0 ? Math.min(100, Math.round((doneBytes / file.size) * 100)) : 100;
            progFill.style.width = pct + "%";
            progTxt.textContent = fmtTpl(T().r2_uploading, {
              name: destKey,
              pct,
              done: fmtBytes(doneBytes),
              total: fmtBytes(file.size),
            });
          };
          updateUi(0);

          if (file.size <= CHUNK_SIZE) {
            const resp = await fetch("/admin/api/r2/upload-single?key=" + encodeURIComponent(destKey) + "&type=" + encodeURIComponent(mime) + "&size=" + file.size, {
              method: "POST",
              headers: { "X-CSRF-Token": STATE.csrfToken, "Content-Type": mime },
              body: file,
              signal,
            });
            const res = await resp.json().catch(() => ({}));
            if (!resp.ok || !res.ok) throw new Error(res.error || ("HTTP " + resp.status));
            updateUi(file.size);
          } else {
            const initResp = await fetch("/admin/api/r2/mpu-create", {
              method: "POST",
              headers: { "Content-Type": "application/json", "X-CSRF-Token": STATE.csrfToken },
              body: JSON.stringify({ key: destKey, contentType: mime, size: file.size }),
              signal,
            });
            const initJson = await initResp.json().catch(() => ({}));
            if (!initResp.ok || !initJson.ok) throw new Error(initJson.error || "Multipart init failed");
            activeMpu = { key: initJson.key, uploadId: initJson.uploadId };

            const parts = [];
            const totalParts = Math.ceil(file.size / CHUNK_SIZE);
            for (let p = 1; p <= totalParts; p++) {
              const start = (p - 1) * CHUNK_SIZE;
              const end = Math.min(file.size, start + CHUNK_SIZE);
              const slice = file.slice(start, end);

              let uploadedPart = null;
              for (let attempt = 0; attempt < 3; attempt++) {
                const pResp = await fetch(
                  "/admin/api/r2/mpu-part?key=" + encodeURIComponent(activeMpu.key) +
                  "&uploadId=" + encodeURIComponent(activeMpu.uploadId) +
                  "&partNumber=" + p,
                  {
                    method: "POST",
                    headers: { "X-CSRF-Token": STATE.csrfToken, "Content-Type": "application/octet-stream" },
                    body: slice,
                    signal,
                  },
                );
                const pJson = await pResp.json().catch(() => ({}));
                if (pResp.ok && pJson.ok) {
                  uploadedPart = { partNumber: pJson.partNumber, etag: pJson.etag };
                  break;
                }
                if (attempt === 2) throw new Error(pJson.error || ("Part " + p + " failed"));
              }
              parts.push(uploadedPart);
              updateUi(end);
            }

            const compResp = await fetch("/admin/api/r2/mpu-complete", {
              method: "POST",
              headers: { "Content-Type": "application/json", "X-CSRF-Token": STATE.csrfToken },
              body: JSON.stringify({ key: activeMpu.key, uploadId: activeMpu.uploadId, parts }),
              signal,
            });
            const compJson = await compResp.json().catch(() => ({}));
            if (!compResp.ok || !compJson.ok) throw new Error(compJson.error || "Multipart complete failed");
            activeMpu = null;
          }

          showToast(fmtTpl(T().r2_upload_done, { name: destKey }));
        } catch (err) {
          if (activeMpu) {
            fetch("/admin/api/r2/mpu-abort", {
              method: "POST",
              headers: { "Content-Type": "application/json", "X-CSRF-Token": STATE.csrfToken },
              body: JSON.stringify(activeMpu),
            }).catch(() => {});
          }
          if (err?.name !== "AbortError") {
            showToast("Upload Error: " + (err?.message || err), true);
          }
          break;
        }
      }

      uploadAbortCtrl = null;
      progWrap.style.display = "none";
      await refreshR2List();
    }

    async function deleteR2File(r2Key) {
      syncDomToState();
      const t = T();
      const fileObj = (r2State.files || []).find(f => f.key === r2Key) || { key: r2Key, folder: "" };
      const bound = findBoundTiersForFile(fileObj);
      const warn = bound.length > 0 ? fmtTpl(t.r2_bound_warn, { where: bound.join(", ") }) : "";
      if (!confirm(fmtTpl(t.r2_confirm_del, { key: r2Key, boundWarn: warn }))) return;

      const resp = await fetch("/admin/api/r2/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": STATE.csrfToken },
        body: JSON.stringify({ key: r2Key }),
      });
      const res = await resp.json().catch(() => ({}));
      if (resp.ok && res.ok) {
        r2State = res.r2;
        renderR2Section();
        renderItems();
      } else {
        showToast("Delete failed: " + (res.error || resp.status), true);
      }
    }

    function ensureTierEntry(itemKey, tierId) {
      const item = cfg.items[itemKey];
      if (!item) return null;
      let tier = (item.tiers || []).find(x => String(x.tierId) === String(tierId));
      if (!tier) {
        const kt = (cfg.knownTiers || []).find(k => String(k.tierId) === String(tierId));
        tier = {
          tierId: String(tierId),
          tierName: kt ? kt.title : "Tier " + tierId,
          minAmountCents: kt ? kt.amountCents : 0,
          r2Folders: [],
          r2Files: [],
          driveUrl: "",
          extractCode: "",
          note: "",
          extraLinks: [],
          customTitle: "",
          customContent: "",
        };
        item.tiers = [...(item.tiers || []), tier];
      }
      if (!Array.isArray(tier.r2Folders)) tier.r2Folders = [];
      if (!Array.isArray(tier.r2Files)) tier.r2Files = [];
      return tier;
    }

    function attachR2SelectionToTier(sel, itemKey, tierId) {
      const val = sel.value;
      sel.value = "";
      if (!val) return;
      syncDomToState();
      const tier = ensureTierEntry(itemKey, tierId);
      if (!tier) return;
      if (val.startsWith("folder:")) {
        const fd = val.slice(7);
        if (fd && !tier.r2Folders.includes(fd)) tier.r2Folders.push(fd);
      } else if (val.startsWith("file:")) {
        const rk = val.slice(5);
        if (rk && !tier.r2Files.includes(rk)) tier.r2Files.push(rk);
      }
      renderR2Section();
      renderItems();
    }

    function removeR2FolderFromTier(itemKey, tierId, folderName) {
      syncDomToState();
      const tier = (cfg.items[itemKey]?.tiers || []).find(x => String(x.tierId) === String(tierId));
      if (!tier || !Array.isArray(tier.r2Folders)) return;
      tier.r2Folders = tier.r2Folders.filter(f => f !== folderName);
      renderR2Section();
      renderItems();
    }

    function removeR2FromTier(itemKey, tierId, r2Key) {
      syncDomToState();
      const tier = (cfg.items[itemKey]?.tiers || []).find(x => String(x.tierId) === String(tierId));
      if (!tier || !Array.isArray(tier.r2Files)) return;
      tier.r2Files = tier.r2Files.filter(k => k !== r2Key);
      renderR2Section();
      renderItems();
    }

    function renderItems() {
      const t = T();
      const box = document.getElementById("itemsContainer");
      const keys = Object.keys(cfg.items || {});
      box.innerHTML = keys.map((key) => {
        const item = cfg.items[key];
        const claimUrl = key === "default" ? STATE.origin + "/" : STATE.origin + "/?item=" + encodeURIComponent(key);
        const directLoginUrl = key === "default" ? STATE.origin + "/login" : STATE.origin + "/login?item=" + encodeURIComponent(key);

        const knownTiers = (cfg.knownTiers && cfg.knownTiers.length > 0)
          ? cfg.knownTiers
          : (item.tiers || []).map(x => ({ tierId: x.tierId, title: x.tierName, amountCents: x.minAmountCents || 500 }));

        const tierRowsHtml = knownTiers.map((kt) => {
          const existing = (item.tiers || []).find(x => String(x.tierId) === String(kt.tierId));
          const checked = Boolean(existing);
          const driveUrl = existing ? (existing.driveUrl ?? "") : "";
          const r2Folders = existing && Array.isArray(existing.r2Folders) ? existing.r2Folders : [];
          const r2Files = existing && Array.isArray(existing.r2Files) ? existing.r2Files : [];
          const allKnownFolders = getAllKnownFolders();
          const sizeMap = new Map((r2State.files || []).map(f => [f.key, f.size]));

          const r2FolderChipsHtml = r2Folders.map((fd) => {
            const cnt = countFilesInFolder(fd);
            return \`<span class="r2-chip folder" data-r2-folder="\${encodeURIComponent(fd)}">\${esc(t.r2_chip_folder_prefix)}<strong>\${esc(fd)}/</strong>\${esc(fmtTpl(t.r2_folder_count_suffix, { count: cnt }))} <button type="button" data-fd="\${encodeURIComponent(fd)}" onclick="removeR2FolderFromTier('\${esc(key)}','\${esc(kt.tierId)}',decodeURIComponent(this.getAttribute('data-fd')))">✕</button></span>\`;
          }).join("");

          const r2FileChipsHtml = r2Files.map((rk) => {
            const szTxt = sizeMap.has(rk) ? " (" + fmtBytes(sizeMap.get(rk)) + ")" : " (missing)";
            return \`<span class="r2-chip" data-r2-file="\${encodeURIComponent(rk)}">📦 \${esc(rk)}\${esc(szTxt)} <button type="button" data-rk="\${encodeURIComponent(rk)}" onclick="removeR2FromTier('\${esc(key)}','\${esc(kt.tierId)}',decodeURIComponent(this.getAttribute('data-rk')))">✕</button></span>\`;
          }).join("");

          const folderOptsHtml = allKnownFolders
            .filter(fd => !r2Folders.includes(fd))
            .map(fd => \`<option value="folder:\${esc(fd)}">📁 \${esc(fd)}/ (\${countFilesInFolder(fd)} files)</option>\`)
            .join("");

          const fileOptsHtml = (r2State.files || [])
            .filter(f => !r2Files.includes(f.key) && (!f.folder || !r2Folders.includes(f.folder)))
            .map(f => \`<option value="file:\${esc(f.key)}">📦 \${esc(f.key)} (\${fmtBytes(f.size)})</option>\`)
            .join("");

          const optGroupsHtml = [
            folderOptsHtml ? \`<optgroup label="\${esc(t.r2_opt_group_folders)}">\${folderOptsHtml}</optgroup>\` : "",
            fileOptsHtml ? \`<optgroup label="\${esc(t.r2_opt_group_files)}">\${fileOptsHtml}</optgroup>\` : "",
          ].join("");
          const extractCode = existing ? (existing.extractCode || "") : "";
          const note = existing ? (existing.note || "") : "";
          const extraLinks = existing && Array.isArray(existing.extraLinks) ? existing.extraLinks : [];
          const customTitle = existing ? (existing.customTitle || "") : "";
          const customContent = existing ? (existing.customContent || "") : "";
          const hasPerks = extraLinks.length > 0 || Boolean(customTitle.trim()) || Boolean(customContent.trim());
          const openKey = key + ":" + kt.tierId;
          const isOpen = openPerksSet.has(openKey) || hasPerks;

          const extraRowsHtml = extraLinks.map((ex, exIdx) => \`
            <div class="extra-link-row">
              <input type="text" class="extra-label" placeholder="\${esc(t.ph_extra_label)}" value="\${esc(ex.label || "")}" oninput="syncDomToState()">
              <input type="url" class="extra-url" placeholder="https://..." value="\${esc(ex.url || "")}" oninput="syncDomToState()">
              <input type="text" class="extra-code" placeholder="\${esc(t.ph_extra_code)}" value="\${esc(ex.code || "")}" oninput="syncDomToState()">
              <button type="button" class="btn danger" style="padding:7px 10px" onclick="removeExtraLink('\${esc(key)}','\${esc(kt.tierId)}',\${exIdx})">✕</button>
            </div>
          \`).join("");

          return \`
            <div class="tier-slot" data-tier-id="\${esc(kt.tierId)}" data-tier-name="\${esc(kt.title)}" data-cents="\${esc(kt.amountCents)}">
              <div style="margin-bottom:10px">
                <label style="display:flex;align-items:center;gap:8px;color:#f8fafc;font-size:14px;margin:0;cursor:pointer">
                  <input type="checkbox" class="tier-enable" \${checked ? "checked" : ""} onchange="syncDomToState()">
                  \${esc(t.lbl_allow_tier)} \${esc(kt.title)} <span style="color:#64748b;font-weight:400">(Tier ID: \${esc(kt.tierId)})</span>
                </label>
              </div>
              <div style="background:rgba(2,132,199,0.08);border:1px solid rgba(56,189,248,0.28);border-radius:9px;padding:11px 12px;margin-bottom:10px">
                <label style="color:#7dd3fc;margin-bottom:4px">\${esc(t.lbl_r2_tier_files)}</label>
                <div class="tier-r2-chips">\${r2FolderChipsHtml}\${r2FileChipsHtml}</div>
                <select class="r2-picker" onchange="attachR2SelectionToTier(this,'\${esc(key)}','\${esc(kt.tierId)}')">
                  <option value="">\${esc(t.r2_select_placeholder)}</option>
                  \${optGroupsHtml}
                </select>
              </div>
              <div class="row" style="margin-bottom:8px">
                <div>
                  <label>\${esc(t.lbl_drive_url_r2)}</label>
                  <input type="url" class="tier-url" placeholder="https://..." value="\${esc(driveUrl)}" oninput="syncDomToState()">
                </div>
                <div>
                  <label>\${esc(t.lbl_extract_code)}</label>
                  <input type="text" class="tier-code" value="\${esc(extractCode)}" oninput="syncDomToState()">
                </div>
              </div>
              <div>
                <label>\${esc(t.lbl_tier_note)}</label>
                <input type="text" class="tier-note" value="\${esc(note)}" oninput="syncDomToState()">
              </div>

              <details class="perks-details" \${isOpen ? "open" : ""} ontoggle="onPerksToggle('\${esc(key)}','\${esc(kt.tierId)}',this.open)">
                <summary>
                  \${esc(t.perks_toggle_title)}
                  \${hasPerks ? \`<span class="status-pill ok" style="margin-left:8px;font-size:11px">\${esc(t.perks_configured_badge)}</span>\` : ""}
                </summary>
                <div style="margin-top:12px">
                  <div class="extra-links-list">\${extraRowsHtml}</div>
                  <div style="margin-bottom:12px">
                    <button type="button" class="btn ghost" style="font-size:12px;padding:6px 12px" onclick="addExtraLink('\${esc(key)}','\${esc(kt.tierId)}')">\${esc(t.btn_add_extra_link)}</button>
                  </div>
                  <div style="margin-bottom:8px">
                    <label>\${esc(t.lbl_custom_title)}</label>
                    <input type="text" class="tier-custom-title" placeholder="\${esc(t.ph_custom_title)}" value="\${esc(customTitle)}" oninput="syncDomToState()">
                  </div>
                  <div>
                    <label>\${esc(t.lbl_custom_content)}</label>
                    <textarea class="tier-custom-content" rows="4" placeholder="\${esc(t.ph_custom_content)}" oninput="syncDomToState()">\${esc(customContent)}</textarea>
                  </div>
                </div>
              </details>
            </div>\`;
        }).join("");

        return \`
          <div class="item-card" data-item-key="\${esc(key)}">
            <div class="link-bar">
              <div>
                \${esc(t.post_link_label)} <code>\${esc(claimUrl)}</code>
                <span style="margin-left:10px;color:#64748b">(\${esc(t.direct_link_label)} <code>\${esc(directLoginUrl)}</code>)</span>
              </div>
              <div style="display:flex;gap:8px;flex-wrap:wrap">
                <button class="btn ghost" type="button" onclick="copyText('\${esc(claimUrl)}')">\${esc(t.btn_copy_page)}</button>
                <button class="btn ghost" type="button" onclick="copyText('\${esc(directLoginUrl)}')">\${esc(t.btn_copy_direct)}</button>
                \${key !== "default" ? \`<button class="btn danger" type="button" onclick="deleteItem('\${esc(key)}')">\${esc(t.btn_del_item)}</button>\` : ""}
              </div>
            </div>
            <div class="row">
              <div>
                <label>\${esc(t.lbl_page_title)}</label>
                <input type="text" class="item-title" value="\${esc(item.title)}" oninput="syncDomToState()">
              </div>
              <div>
                <label>\${esc(t.lbl_page_sub)}</label>
                <input type="text" class="item-subtitle" value="\${esc(item.subtitle || "")}" oninput="syncDomToState()">
              </div>
            </div>
            <label style="display:inline-flex;align-items:center;gap:8px;color:#4ade80;cursor:pointer;margin-bottom:4px">
              <input type="checkbox" class="item-enabled" \${item.enabled !== false ? "checked" : ""} onchange="syncDomToState()">
              \${esc(t.lbl_item_enabled)}
            </label>
            \${tierRowsHtml}
          </div>\`;
      }).join("");
    }

    function syncDomToState() {
      const cards = document.querySelectorAll(".item-card");
      if (cards.length === 0) return;
      cards.forEach((card) => {
        const key = card.getAttribute("data-item-key");
        if (!cfg.items[key]) return;
        cfg.items[key].title = card.querySelector(".item-title").value.trim() || key;
        cfg.items[key].subtitle = card.querySelector(".item-subtitle").value.trim();
        cfg.items[key].enabled = card.querySelector(".item-enabled").checked;

        const tiers = [];
        card.querySelectorAll(".tier-slot").forEach((slot) => {
          if (slot.querySelector(".tier-enable").checked) {
            const extraLinks = [];
            slot.querySelectorAll(".extra-link-row").forEach((er) => {
              const label = er.querySelector(".extra-label").value.trim();
              const url = er.querySelector(".extra-url").value.trim();
              const code = er.querySelector(".extra-code").value.trim();
              if (label || url || code) extraLinks.push({ label, url, code });
            });
            const r2Folders = [];
            slot.querySelectorAll("[data-r2-folder]").forEach((ch) => {
              const fd = decodeURIComponent(ch.getAttribute("data-r2-folder") || "");
              if (fd) r2Folders.push(fd);
            });
            const r2Files = [];
            slot.querySelectorAll("[data-r2-file]").forEach((ch) => {
              const rk = decodeURIComponent(ch.getAttribute("data-r2-file") || "");
              if (rk) r2Files.push(rk);
            });
            tiers.push({
              tierId: slot.getAttribute("data-tier-id"),
              tierName: slot.getAttribute("data-tier-name"),
              minAmountCents: Number(slot.getAttribute("data-cents") || 0),
              r2Folders,
              r2Files,
              driveUrl: slot.querySelector(".tier-url").value.trim(),
              extractCode: slot.querySelector(".tier-code").value.trim(),
              note: slot.querySelector(".tier-note").value.trim(),
              extraLinks,
              customTitle: slot.querySelector(".tier-custom-title").value.trim(),
              customContent: slot.querySelector(".tier-custom-content").value.trim(),
            });
          }
        });
        cfg.items[key].tiers = tiers;
      });
      cfg.allowR2Overage = document.getElementById("allowR2OverageCheckbox").checked;
      cfg.allowFreeTrial = document.getElementById("allowTrialCheckbox").checked;
      cfg.dailyModLimit = Math.min(500, Math.max(0, Number(document.getElementById("dailyLimitInput").value || 0)));
      cfg.dlTtlMinutes = Math.min(1440, Math.max(3, Number(document.getElementById("dlTtlInput").value || 15)));
      cfg.bindDlToIp = document.getElementById("bindIpCheckbox").checked;
    }

    async function onToggleR2Overage(checked) {
      cfg.allowR2Overage = Boolean(checked);
      renderR2Section();
      await saveAll();
    }

    function addExtraLink(itemKey, tierId) {
      syncDomToState();
      const item = cfg.items[itemKey];
      if (!item) return;
      let tier = (item.tiers || []).find(t => String(t.tierId) === String(tierId));
      if (!tier) {
        const kt = (cfg.knownTiers || []).find(k => String(k.tierId) === String(tierId));
        tier = {
          tierId: String(tierId),
          tierName: kt ? kt.title : "Tier " + tierId,
          minAmountCents: kt ? kt.amountCents : 0,
          driveUrl: "",
          extractCode: "",
          note: "",
          extraLinks: [],
          customTitle: "",
          customContent: "",
        };
        item.tiers = [...(item.tiers || []), tier];
      }
      if (!Array.isArray(tier.extraLinks)) tier.extraLinks = [];
      tier.extraLinks.push({ label: "", url: "", code: "" });
      openPerksSet.add(itemKey + ":" + tierId);
      renderItems();
    }

    function removeExtraLink(itemKey, tierId, idx) {
      syncDomToState();
      const tier = (cfg.items[itemKey]?.tiers || []).find(t => String(t.tierId) === String(tierId));
      if (!tier || !Array.isArray(tier.extraLinks)) return;
      tier.extraLinks.splice(idx, 1);
      openPerksSet.add(itemKey + ":" + tierId);
      renderItems();
    }

    function addNewItem() {
      const slug = prompt(T().prompt_slug);
      if (!slug) return;
      const clean = slug.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "");
      if (!clean || cfg.items[clean]) return;
      syncDomToState();
      cfg.items[clean] = {
        enabled: true,
        title: clean,
        subtitle: "",
        tiers: (cfg.knownTiers || []).map(kt => ({
          tierId: kt.tierId,
          tierName: kt.title,
          minAmountCents: kt.amountCents,
          r2Folders: [],
          r2Files: [],
          driveUrl: "",
          extractCode: "",
          note: "",
        })),
      };
      renderItems();
    }

    function deleteItem(key) {
      if (!confirm(T().confirm_del_item.replace("{key}", key))) return;
      syncDomToState();
      delete cfg.items[key];
      renderItems();
    }

    async function saveAll() {
      syncDomToState();
      const resp = await fetch("/admin/api/save-config", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": STATE.csrfToken },
        body: JSON.stringify({
          items: cfg.items,
          blockedUserIds: cfg.blockedUserIds || [],
          blockedProfiles: cfg.blockedProfiles || {},
          allowR2Overage: Boolean(cfg.allowR2Overage),
          allowFreeTrial: cfg.allowFreeTrial,
          dailyModLimit: cfg.dailyModLimit,
          dlTtlMinutes: cfg.dlTtlMinutes,
          bindDlToIp: cfg.bindDlToIp,
        }),
      });
      const res = await resp.json().catch(() => ({}));
      if (resp.ok && res.ok) { renderR2Section(); renderBlocklistManager(); showToast(T().toast_saved); }
      else showToast("Error: " + (res.error || resp.status), true);
    }

    // ==================== Visual Blocked Accounts Manager (UID + Name + Email + Drag-Select!) ====================
    const selectedBanUids = new Set();
    let isBanDragging = false;
    let banDragTargetState = true;

    document.addEventListener("mouseup", () => { isBanDragging = false; });

    function collectAllKnownPatronsMap() {
      const m = new Map();
      const merge = (uid, name, email) => {
        const u = String(uid || "").trim();
        if (!u) return;
        const prev = m.get(u) || { uid: u, name: "", email: "" };
        if (name && !prev.name) prev.name = String(name);
        if (email && !prev.email) prev.email = String(email);
        m.set(u, prev);
      };
      for (const [u, prof] of Object.entries(cfg.blockedProfiles || {})) {
        merge(u, prof?.name, prof?.email);
      }
      for (const l of logs || []) {
        merge(l.patreon_user_id, l.patreon_username, l.patreon_email);
      }
      for (const f of feedLogs || []) {
        merge(f.userId, f.userName, f.userEmail);
      }
      return m;
    }

    function resolvePatronProfile(uid) {
      const u = String(uid || "").trim();
      const known = collectAllKnownPatronsMap().get(u);
      return {
        uid: u,
        name: known?.name || "",
        email: known?.email || "",
      };
    }

    function renderBlocklistManager() {
      const t = T();
      if (!Array.isArray(cfg.blockedUserIds)) cfg.blockedUserIds = [];
      if (!cfg.blockedProfiles || typeof cfg.blockedProfiles !== "object") cfg.blockedProfiles = {};

      const blockedList = cfg.blockedUserIds;
      const blockedSet = new Set(blockedList);
      for (const s of Array.from(selectedBanUids)) {
        if (!blockedSet.has(s)) selectedBanUids.delete(s);
      }

      const knownMap = collectAllKnownPatronsMap();
      const adminUid = String(STATE.adminUser.userId || "");
      const pickerCandidates = Array.from(knownMap.values()).filter(
        p => p.uid && p.uid !== adminUid && !blockedSet.has(p.uid),
      );
      const pickerEl = document.getElementById("blockKnownPicker");
      pickerEl.innerHTML = [
        \`<option value="">\${esc(t.ban_picker_ph)}</option>\`,
        ...pickerCandidates.map(p => {
          const emTxt = p.email ? (" · ✉️ " + p.email) : "";
          return \`<option value="\${esc(p.uid)}">🚫 \${esc(p.name || ("User#" + p.uid))} · UID: #\${esc(p.uid)}\${esc(emTxt)}</option>\`;
        }),
      ].join("");

      const toolbar = document.getElementById("blockedListToolbar");
      const listEl = document.getElementById("blockedCardsList");
      if (blockedList.length === 0) {
        toolbar.style.display = "none";
        listEl.innerHTML = \`<div style="color:#64748b;font-size:13px;padding:6px 2px">\${esc(t.ban_empty_hint)}</div>\`;
        return;
      }

      toolbar.style.display = "flex";
      document.getElementById("banTotalPill").textContent = String(blockedList.length);
      document.getElementById("banSelAllCb").checked = selectedBanUids.size === blockedList.length && blockedList.length > 0;
      const batchBtn = document.getElementById("btnBatchUnban");
      batchBtn.textContent = fmtTpl(t.ban_btn_batch_unban, { count: selectedBanUids.size });
      batchBtn.disabled = selectedBanUids.size === 0;
      batchBtn.style.opacity = selectedBanUids.size === 0 ? "0.45" : "1";

      listEl.innerHTML = blockedList.map((uid) => {
        const prof = resolvePatronProfile(uid);
        if (prof.name || prof.email) {
          cfg.blockedProfiles[uid] = { name: prof.name, email: prof.email };
        }
        const checked = selectedBanUids.has(uid);
        const nameTxt = prof.name || t.ban_unknown_user;
        const emailHtml = prof.email
          ? \`<span style="background:rgba(251,191,36,0.14);border:1px solid rgba(251,191,36,0.38);color:#fde68a;border-radius:6px;padding:2px 8px;font-size:12px;font-weight:600">✉️ \${esc(prof.email)}</span>\`
          : \`<span style="color:#64748b;font-size:12px">\${esc(t.ban_no_email)}</span>\`;

        return \`
          <div class="ban-row" data-uid="\${esc(uid)}"
            onmousedown="onBanRowMouseDown(event, '\${esc(uid)}')"
            onmouseenter="onBanRowMouseEnter(event, '\${esc(uid)}')"
            style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:9px 12px;margin-bottom:6px;border-radius:10px;cursor:pointer;border:1px solid \${checked ? '#38bdf8' : 'rgba(239,68,68,0.32)'};background:\${checked ? 'rgba(56,189,248,0.14)' : 'rgba(239,68,68,0.07)'}">
            <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;min-width:0">
              <input type="checkbox" \${checked ? "checked" : ""} style="width:16px;height:16px;pointer-events:none">
              <span style="font-weight:800;color:#f8fafc;font-size:14px">🚫 \${esc(nameTxt)}</span>
              <code style="background:rgba(56,189,248,0.14);color:#38bdf8;padding:2px 8px;border-radius:6px;font-size:12.5px;font-weight:700">UID: #\${esc(uid)}</code>
              \${emailHtml}
            </div>
            <button type="button" class="btn ghost" style="padding:4px 11px;font-size:12px"
              onmousedown="event.stopPropagation()"
              onclick="event.stopPropagation();toggleBlockUser('\${esc(uid)}')">🔓 \${esc(t.btn_unban)}</button>
          </div>\`;
      }).join("");
    }

    function onBanRowMouseDown(ev, uid) {
      if (ev.button !== 0) return;
      isBanDragging = true;
      banDragTargetState = !selectedBanUids.has(uid);
      if (banDragTargetState) selectedBanUids.add(uid);
      else selectedBanUids.delete(uid);
      renderBlocklistManager();
    }

    function onBanRowMouseEnter(ev, uid) {
      if (!isBanDragging || ev.buttons !== 1) return;
      if (banDragTargetState) selectedBanUids.add(uid);
      else selectedBanUids.delete(uid);
      renderBlocklistManager();
    }

    function toggleSelectAllBanned(checked) {
      selectedBanUids.clear();
      if (checked) {
        for (const u of cfg.blockedUserIds || []) selectedBanUids.add(u);
      }
      renderBlocklistManager();
    }

    async function batchUnblockSelected() {
      if (selectedBanUids.size === 0) return;
      syncDomToState();
      cfg.blockedUserIds = (cfg.blockedUserIds || []).filter(u => !selectedBanUids.has(u));
      selectedBanUids.clear();
      await saveAll();
      renderLogs();
    }

    async function onPickKnownUserToBlock(sel) {
      const uid = sel.value;
      sel.value = "";
      if (!uid) return;
      await toggleBlockUser(uid);
    }

    async function addManualBlock() {
      const inp = document.getElementById("banManualInput");
      const raw = (inp.value || "").trim().replace(/^#/, "");
      if (!raw) return;
      inp.value = "";

      let targetUid = raw;
      if (raw.includes("@")) {
        const lowerEm = raw.toLowerCase();
        const found = Array.from(collectAllKnownPatronsMap().values()).find(p => (p.email || "").toLowerCase() === lowerEm);
        if (!found) {
          showToast("No subscriber with email [" + raw + "] found in history — please enter numeric UID.", true);
          return;
        }
        targetUid = found.uid;
      }
      if (String(targetUid) === String(STATE.adminUser.userId)) return;
      if (!(cfg.blockedUserIds || []).includes(targetUid)) {
        await toggleBlockUser(targetUid);
      }
    }

    async function toggleBlockUser(uid) {
      syncDomToState();
      const u = String(uid || "").trim();
      if (!u || u === String(STATE.adminUser.userId)) return;
      if (!cfg.blockedProfiles || typeof cfg.blockedProfiles !== "object") cfg.blockedProfiles = {};
      const set = new Set(cfg.blockedUserIds || []);
      if (set.has(u)) {
        set.delete(u);
        selectedBanUids.delete(u);
      } else {
        set.add(u);
        const prof = resolvePatronProfile(u);
        if (prof.name || prof.email) {
          cfg.blockedProfiles[u] = { name: prof.name, email: prof.email };
        }
      }
      cfg.blockedUserIds = Array.from(set);
      await saveAll();
      renderLogs();
    }

    async function clearLogs() {
      const t = T();
      const target = activeLogTab === "proofs" ? "proofs" : "recent";
      const confirmMsg = target === "proofs" ? t.confirm_clear_logs : t.confirm_clear_recent;
      if (!confirm(confirmMsg)) return;
      const resp = await fetch("/admin/api/clear-logs", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": STATE.csrfToken },
        body: JSON.stringify({ target }),
      });
      if (resp.ok) {
        if (target === "proofs") {
          logs = [];
          STATE.totalStoredCount = 0;
        } else {
          feedLogs = [];
        }
        renderStats();
        renderLogs();
      }
    }

    function copyEnglishProof(idx) {
      const l = window._filteredLogs[idx];
      if (!l) return;
      const proof = [
        "=== PATREON OAUTH 2.0 DIGITAL REWARD DELIVERY PROOF ===",
        "Status: " + l.status,
        "Verification Method: " + l.verification,
        "Campaign ID: " + l.campaign_id,
        "Patreon User ID (Permanent UID): " + l.patreon_user_id,
        "Patreon Username: " + l.patreon_username,
        "Patreon Verified Email: " + (l.patreon_email || "N/A"),
        "Reward Item Claimed: " + l.reward_item,
        "Entitled Paid Tier(s): " + l.unlocked_tiers,
        "Delivered Cloud Resource URL: " + l.delivered_url,
        "First Accessed (UTC): " + l.first_delivered_utc,
        "Last Accessed (UTC): " + l.last_delivered_utc,
        "Total Successful Deliveries: " + l.access_count + " (Max 10m Burst: " + (l.max_burst_10m || 1) + ")",
        "Client IP & Country History: " + (l.ip_history || []).join(", "),
        "======================================================="
      ].join("\\n");
      copyText(proof);
    }

    function renderLogs() {
      const t = T();
      const box = document.getElementById("logsContainer");
      const q = (document.getElementById("logSearchInput").value || "").trim().toLowerCase();
      const blockedSet = new Set(cfg.blockedUserIds || []);

      if (activeLogTab === "recent") {
        const filteredFeed = q
          ? feedLogs.filter(f =>
              String(f.userId).toLowerCase().includes(q) ||
              String(f.userName).toLowerCase().includes(q) ||
              String(f.userEmail).toLowerCase().includes(q) ||
              String(f.item).toLowerCase().includes(q) ||
              String(f.detailEn).toLowerCase().includes(q)
            )
          : feedLogs;

        if (filteredFeed.length === 0) {
          box.innerHTML = \`<p style="color:#64748b;margin:0">\${esc(t.no_recent_logs)}</p>\`;
          return;
        }

        box.innerHTML = \`
          <div style="overflow-x:auto">
            <table>
              <thead>
                <tr>
                  <th>\${esc(t.col_time_feed)}</th>
                  <th>\${esc(t.col_status)}</th>
                  <th>\${esc(t.col_item)}</th>
                  <th>\${esc(t.col_user)}</th>
                  <th>\${esc(t.col_burst)}</th>
                  <th>\${esc(t.col_detail)}</th>
                  <th>\${esc(t.col_ip_single)}</th>
                  <th>\${esc(t.col_actions)}</th>
                </tr>
              </thead>
              <tbody>
                \${filteredFeed.map((f) => {
                  const isOk = f.status === "DELIVERED";
                  const isBlocked = blockedSet.has(String(f.userId));
                  const flags = Array.isArray(f.riskFlags) ? f.riskFlags : [];
                  const flagsHtml = flags.length > 0
                    ? flags.map(fl => \`<span class="flag-badge \${fl === 'CREATOR_PREVIEW' ? 'preview' : ''}">\${esc(fl)}</span>\`).join("")
                    : \`<span class="flag-badge ok">NORMAL</span>\`;
                  const minGapTxt = f.minGapSec !== null && f.minGapSec !== undefined ? \`, MinGap: \${f.minGapSec}s\` : "";
                  return \`<tr>
                    <td style="white-space:nowrap;color:#cbd5e1"><strong>\${esc((f.at || "").replace("T"," ").slice(0,19))}</strong></td>
                    <td><span class="status-pill \${isOk ? 'ok' : 'deny'}">\${esc(isOk ? t.status_ok : t.status_deny)}</span></td>
                    <td><code>\${esc(f.item)}</code></td>
                    <td>
                      <div><strong>\${esc(f.userName)}</strong> <span style="color:#38bdf8">(#\${esc(f.userId)})</span></div>
                      <div style="color:#94a3b8;font-size:12px;max-width:220px;word-break:break-all">\${esc(f.userEmail || "-")}</div>
                    </td>
                    <td>
                      <div style="margin-bottom:4px">
                        <strong>Hits: \${esc(f.uidHits || 1)}x</strong>
                        <span style="color:#94a3b8"> (10m: \${esc(f.burst10m || 1)}x\${esc(minGapTxt)})</span>
                      </div>
                      <div>\${flagsHtml}</div>
                    </td>
                    <td style="min-width:190px;max-width:280px;word-break:break-word">
                      <div style="color:\${isOk ? '#4ade80' : '#fca5a5'};font-weight:600">\${esc(f.detailEn)}</div>
                      \${f.deliveredUrl ? \`<div style="color:#64748b;font-size:11.5px">\${esc(f.deliveredUrl)}</div>\` : ""}
                    </td>
                    <td style="color:#94a3b8">\${formatIpHtml(f.ipTag)}</td>
                    <td style="white-space:nowrap">
                      \${String(f.userId) !== String(STATE.adminUser.userId)
                        ? \`<button class="btn \${isBlocked ? 'ghost' : 'danger'}" style="padding:4px 9px;font-size:11.5px" onclick="toggleBlockUser('\${esc(f.userId)}')">\${esc(isBlocked ? t.btn_unban : t.btn_ban)}</button>\`
                        : \`<span style="color:#64748b;font-size:12px">-</span>\`}
                    </td>
                  </tr>\`;
                }).join("")}
              </tbody>
            </table>
          </div>\`;
        return;
      }

      const filtered = q
        ? logs.filter(l =>
            String(l.patreon_user_id).toLowerCase().includes(q) ||
            String(l.patreon_username).toLowerCase().includes(q) ||
            String(l.patreon_email).toLowerCase().includes(q) ||
            String(l.reward_item).toLowerCase().includes(q)
          )
        : logs;
      window._filteredLogs = filtered;

      if (filtered.length === 0) {
        box.innerHTML = \`<p style="color:#64748b;margin:0">\${esc(t.no_logs)}</p>\`;
        return;
      }

      box.innerHTML = \`
        <div style="overflow-x:auto">
          <table>
            <thead>
              <tr>
                <th>\${esc(t.col_time)}</th>
                <th>\${esc(t.col_item)}</th>
                <th>\${esc(t.col_user)}</th>
                <th>\${esc(t.col_burst)}</th>
                <th>\${esc(t.col_tier)}</th>
                <th>\${esc(t.col_ips)}</th>
                <th>\${esc(t.col_actions)}</th>
              </tr>
            </thead>
            <tbody>
              \${filtered.map((l, idx) => {
                const isBlocked = blockedSet.has(String(l.patreon_user_id));
                const flags = Array.isArray(l.risk_flags) ? l.risk_flags : [];
                const flagsHtml = flags.length > 0
                  ? flags.map(f => \`<span class="flag-badge \${f === 'CREATOR_PREVIEW' ? 'preview' : ''}">\${esc(f)}</span>\`).join("")
                  : \`<span class="flag-badge ok">NORMAL</span>\`;
                const minIntTxt = l.min_interval_sec !== null && l.min_interval_sec !== undefined ? \`, MinGap: \${l.min_interval_sec}s\` : "";
                return \`<tr>
                  <td style="white-space:nowrap;color:#cbd5e1">
                    <div><strong>\${esc((l.last_delivered_utc || "").replace("T"," ").slice(0,19))}</strong></div>
                    <div style="color:#64748b;font-size:11.5px">1st: \${esc((l.first_delivered_utc || "").replace("T"," ").slice(0,19))}</div>
                  </td>
                  <td><code>\${esc(l.reward_item)}</code></td>
                  <td>
                    <div><strong>\${esc(l.patreon_username)}</strong> <span style="color:#38bdf8">(#\${esc(l.patreon_user_id)})</span></div>
                    <div style="color:#94a3b8;font-size:12px;max-width:220px;word-break:break-all">\${esc(l.patreon_email || "-")}</div>
                  </td>
                  <td>
                    <div style="margin-bottom:4px">
                      <strong>Total: \${esc(l.access_count)}x</strong>
                      <span style="color:#94a3b8"> (10m Peak: \${esc(l.max_burst_10m || 1)}x\${esc(minIntTxt)})</span>
                    </div>
                    <div>\${flagsHtml}</div>
                  </td>
                  <td style="min-width:190px;max-width:270px;word-break:break-word">
                    <div style="color:#4ade80;font-weight:600">\${esc(l.unlocked_tiers)}</div>
                    <div style="color:#64748b;font-size:11.5px">\${esc(l.delivered_url)}</div>
                  </td>
                  <td style="color:#94a3b8">\${(l.ip_history || []).map(formatIpHtml).join('<div style="height:4px"></div>')}</td>
                  <td style="white-space:nowrap">
                    <button class="btn ghost" style="padding:4px 9px;font-size:11.5px;margin-right:4px" onclick="copyEnglishProof(\${idx})">\${esc(t.btn_copy_proof)}</button>
                    \${String(l.patreon_user_id) !== String(STATE.adminUser.userId)
                      ? \`<button class="btn \${isBlocked ? 'ghost' : 'danger'}" style="padding:4px 9px;font-size:11.5px" onclick="toggleBlockUser('\${esc(l.patreon_user_id)}')">\${esc(isBlocked ? t.btn_unban : t.btn_ban)}</button>\`
                      : ""}
                  </td>
                </tr>\`;
              }).join("")}
            </tbody>
          </table>
        </div>\`;
    }

    document.getElementById("allowR2OverageCheckbox").checked = Boolean(cfg.allowR2Overage);
    document.getElementById("allowTrialCheckbox").checked = Boolean(cfg.allowFreeTrial);
    document.getElementById("dailyLimitInput").value = Number(cfg.dailyModLimit ?? 20);
    document.getElementById("dlTtlInput").value = Number(cfg.dlTtlMinutes || 15);
    document.getElementById("bindIpCheckbox").checked = cfg.bindDlToIp !== false;
    applyStaticLabels();
    renderR2Section();
    renderItems();
    renderBlocklistManager();
    renderStats();
    renderLogs();
  </script>
</body>
</html>`;

  return new Response(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store, private",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}

function csvEscape(val) {
  const s = String(val ?? "");
  if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const isHttps = url.protocol === "https:";
    const stateCookieName = getStateCookieName(isHttps);
    const adminCookieName = getAdminCookieName(isHttps);
    const cookieHeader = request.headers.get("Cookie");
    const lang = detectLang(request);
    const userAgent = env.APP_USER_AGENT || "PatreonGateR2/1.0 (+https://github.com/BakaMai/patreon-gate-r2)";
    const redirectUri = getRedirectUri(env, url);
    const stateSecret = getSigningSecret(env, "oauth-state");
    const adminSecret = getSigningSecret(env, "admin-session");
    const dlSecret = getSigningSecret(env, "r2-dl-token");

    const hasKv = Boolean(env.GATE_KV);
    const hasR2 = Boolean(env.GATE_R2);
    const hasClientId = Boolean(String(env.PATREON_CLIENT_ID || "").trim());
    const hasClientSecret = Boolean(String(env.PATREON_CLIENT_SECRET || "").trim());
    const hasEnvOwner = Boolean(String(env.CREATOR_EMAIL || "").trim() || String(env.CREATOR_USER_ID || "").trim());
    let preConfig = hasKv ? await loadGateConfig(env) : null;
    const hasOwnerRule = hasEnvOwner || Boolean(preConfig?.creatorUserId);

    if (!hasKv || !hasR2 || !hasClientId || !hasClientSecret || !hasOwnerRule) {
      return renderFrontPage(
        lang,
        "Patreon Gate R2 Setup",
        {
          view: "setup",
          badgeKey: "setup_badge",
          badgeStyle: "",
          callbackUrl: redirectUri,
          hasKv,
          hasR2,
          hasClientId,
          hasClientSecret,
          hasOwnerRule,
        },
        { status: 503 },
      );
    }

    // ==================== R2 Signed Self-Destructing IP-Bound Download (/dl/*) ====================
    if (url.pathname === "/dl" || url.pathname.startsWith("/dl/")) {
      if (request.method !== "GET" && request.method !== "HEAD") {
        return new Response("Method Not Allowed", { status: 405 });
      }
      const tokenStr = url.searchParams.get("t") || "";
      const verified = await verifySignedR2Token(dlSecret, tokenStr);
      if (!verified.ok) {
        return renderFrontPage(
          lang,
          "Link Expired",
          {
            view: "message",
            badgeKey: "badge_deny",
            badgeStyle: "deny",
            titleKey: "dl_expired_title",
            descKey: "dl_expired_desc",
            descVars: { mins: preConfig?.dlTtlMinutes || DEFAULT_DL_TTL_MINUTES },
            backHref: "/",
          },
          { status: 403 },
        );
      }

      const curIp = getClientIpAndCountry(request).ip;
      if (verified.boundIp !== "*" && verified.boundIp !== curIp) {
        return renderFrontPage(
          lang,
          "IP Mismatch",
          {
            view: "message",
            badgeKey: "badge_deny",
            badgeStyle: "deny",
            titleKey: "dl_ip_title",
            descKey: "dl_ip_desc",
            backHref: "/",
          },
          { status: 403 },
        );
      }

      // Instant revocation if Creator banned this UID after the link was issued!
      const envBlocked = String(env.BLOCKED_USER_IDS || "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const blockedSet = new Set([...(preConfig?.blockedUserIds || []), ...envBlocked]);
      if (blockedSet.has(verified.userId)) {
        return renderFrontPage(
          lang,
          "Restricted",
          { view: "message", badgeKey: "badge_deny", badgeStyle: "deny", titleKey: "blocked_title", descKey: "blocked_desc", detailCode: `UID: ${verified.userId}` },
          { status: 403 },
        );
      }

      const rangeHeader = request.headers.get("Range");
      let isContinuationRange = false;
      if (rangeHeader) {
        const rm = /^bytes=(\d*)-/i.exec(rangeHeader.trim());
        if (rm && rm[1] !== "" && Number(rm[1]) > 0) isContinuationRange = true;
      }

      const creatorId = String(env.CREATOR_USER_ID || preConfig?.creatorUserId || "");
      const dailyCap = Number(preConfig?.dailyModLimit ?? DEFAULT_DAILY_MOD_LIMIT);
      const shouldCheckQuota = dailyCap > 0 && verified.userId !== creatorId && request.method === "GET" && !isContinuationRange;

      const [quotaResult, headObj] = await Promise.all([
        shouldCheckQuota
          ? checkKvDailyDistinctModQuota(env.GATE_KV, verified.userId, verified.r2Key, dailyCap)
          : Promise.resolve({ allowed: true }),
        env.GATE_R2.head(verified.r2Key),
      ]);

      if (!quotaResult.allowed) {
        await recordRecentFeedEvent(env, {
          status: "BLOCKED",
          itemKey: "dl-quota",
          userId: verified.userId,
          detailEn: `24h distinct MOD download limit reached (${dailyCap}/${dailyCap})`,
          deliveredUrl: verified.r2Key,
          ipTag: getClientIpAndCountry(request).tag,
          isCreatorSelf: false,
          creatorUid: creatorId,
        });
        return renderFrontPage(
          lang,
          "Daily Limit Reached",
          {
            view: "message",
            badgeKey: "badge_deny",
            badgeStyle: "deny",
            titleKey: "dl_quota_title",
            descKey: "dl_quota_desc",
            descVars: { limit: dailyCap },
            backHref: "/",
          },
          { status: 429 },
        );
      }

      if (!headObj) {
        return renderFrontPage(
          lang,
          "404 Not Found",
          {
            view: "message",
            badgeKey: "badge_error",
            badgeStyle: "deny",
            titleKey: "dl_missing_title",
            descKey: "dl_missing_desc",
            detailCode: verified.r2Key,
            backHref: "/",
          },
          { status: 404 },
        );
      }

      const totalSize = Number(headObj.size || 0);
      const baseName = verified.r2Key.split("/").pop() || "download.bin";
      const asciiName = baseName.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
      const contentDisp = `attachment; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(baseName)}`;
      const contentType = headObj.httpMetadata?.contentType || "application/octet-stream";

      const baseHeaders = new Headers({
        "Content-Type": contentType,
        "Content-Disposition": contentDisp,
        "Accept-Ranges": "bytes",
        "Cache-Control": "private, no-store",
        "X-Robots-Tag": "noindex, nofollow",
      });
      if (headObj.httpEtag) baseHeaders.set("ETag", headObj.httpEtag);

      if (request.method === "HEAD") {
        baseHeaders.set("Content-Length", String(totalSize));
        return new Response(null, { status: 200, headers: baseHeaders });
      }

      if (rangeHeader && totalSize > 0) {
        const m = /^bytes=(\d*)-(\d*)$/i.exec(rangeHeader.trim());
        if (m) {
          let start = m[1] === "" ? 0 : Number(m[1]);
          let end = m[2] === "" ? totalSize - 1 : Math.min(totalSize - 1, Number(m[2]));
          if (m[1] === "" && m[2] !== "") {
            const suffixLen = Number(m[2]);
            start = Math.max(0, totalSize - suffixLen);
            end = totalSize - 1;
          }
          if (!Number.isFinite(start) || !Number.isFinite(end) || start > end || start >= totalSize) {
            baseHeaders.set("Content-Range", `bytes */${totalSize}`);
            return new Response(null, { status: 416, headers: baseHeaders });
          }
          const length = end - start + 1;
          const partObj = await env.GATE_R2.get(verified.r2Key, { range: { offset: start, length } });
          if (!partObj) return new Response("Not Found", { status: 404 });
          baseHeaders.set("Content-Range", `bytes ${start}-${end}/${totalSize}`);
          baseHeaders.set("Content-Length", String(length));
          return new Response(partObj.body, { status: 206, headers: baseHeaders });
        }
      }

      const fullObj = await env.GATE_R2.get(verified.r2Key);
      if (!fullObj) return new Response("Not Found", { status: 404 });
      baseHeaders.set("Content-Length", String(totalSize));
      return new Response(fullObj.body, { status: 200, headers: baseHeaders });
    }

    // ==================== 管理后台路由 (/admin/*) ====================
    if (url.pathname === "/admin/logout") {
      return new Response(null, {
        status: 302,
        headers: {
          Location: "/admin",
          "Set-Cookie": formatCookie(adminCookieName, "", { isHttps, maxAge: 0 }),
        },
      });
    }

    if (url.pathname === "/admin/login") {
      const state = await createSignedState(stateSecret, "admin", "admin");
      const authUrl = new URL("https://www.patreon.com/oauth2/authorize");
      authUrl.searchParams.set("response_type", "code");
      authUrl.searchParams.set("client_id", env.PATREON_CLIENT_ID);
      authUrl.searchParams.set("redirect_uri", redirectUri);
      authUrl.searchParams.set("scope", "identity identity[email] campaigns");
      authUrl.searchParams.set("state", state);

      return new Response(null, {
        status: 302,
        headers: {
          Location: authUrl.toString(),
          "Cache-Control": "no-store",
          "Set-Cookie": formatCookie(stateCookieName, state, { isHttps, maxAge: 600 }),
        },
      });
    }

    if (url.pathname === "/admin") {
      const adminCookie = getCookie(cookieHeader, adminCookieName);
      const adminSession = await verifyAdminSession(adminSecret, adminCookie);
      if (!adminSession) {
        return renderAdminLoginGate(lang, "login");
      }
      const config = preConfig || (await loadGateConfig(env));
      const creatorId = String(env.CREATOR_USER_ID || config.creatorUserId || adminSession.userId || "");
      const [recentFeed, deliveries, r2Data] = await Promise.all([
        getRecentFeedEvents(env, creatorId),
        getDeliveryRecords(env, creatorId),
        listR2ModsAndQuota(env, config.r2Folders || []),
      ]);
      return renderAdminDashboard(url.origin, lang, adminSession, config, recentFeed, deliveries, r2Data);
    }

    if (url.pathname === "/admin/api/export-csv") {
      const adminCookie = getCookie(cookieHeader, adminCookieName);
      const adminSession = await verifyAdminSession(adminSecret, adminCookie);
      if (!adminSession) return new Response("Unauthorized", { status: 401 });

      const config = preConfig || (await loadGateConfig(env));
      const creatorId = String(env.CREATOR_USER_ID || config.creatorUserId || adminSession.userId || "");
      const deliveries = await getDeliveryRecords(env, creatorId);
      const cols = [
        "status",
        "patreon_user_id",
        "patreon_username",
        "patreon_email",
        "campaign_id",
        "reward_item",
        "unlocked_tiers",
        "delivered_url",
        "first_delivered_utc",
        "last_delivered_utc",
        "access_count",
        "max_burst_10m",
        "min_interval_sec",
        "risk_flags",
        "ip_history",
        "verification",
      ];
      const rows = [
        cols.join(","),
        ...deliveries.map((r) =>
          cols
            .map((c) => {
              const v = Array.isArray(r[c]) ? r[c].join(" | ") : r[c];
              return csvEscape(v);
            })
            .join(","),
        ),
      ];
      const dateTag = new Date().toISOString().slice(0, 10);
      return new Response(rows.join("\r\n"), {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="patreon_delivery_proof_${dateTag}.csv"`,
          "Cache-Control": "no-store",
        },
      });
    }

    if (url.pathname === "/admin/api/r2/test-dl" && request.method === "GET") {
      const adminCookie = getCookie(cookieHeader, adminCookieName);
      const adminSession = await verifyAdminSession(adminSecret, adminCookie);
      if (!adminSession) return new Response("Unauthorized", { status: 401 });
      const rawKey = url.searchParams.get("key") || "";
      if (!rawKey) return new Response("Missing key", { status: 400 });
      const curIp = getClientIpAndCountry(request).ip;
      const testUrl = await createSignedR2Url(dlSecret, rawKey, adminSession.userId, curIp, 15, false);
      return new Response(null, { status: 302, headers: { Location: testUrl, "Cache-Control": "no-store" } });
    }

    if (url.pathname.startsWith("/admin/api/")) {
      if (request.method !== "POST") {
        return Response.json({ ok: false, error: "Method Not Allowed" }, { status: 405 });
      }
      const adminCookie = getCookie(cookieHeader, adminCookieName);
      const adminSession = await verifyAdminSession(adminSecret, adminCookie);
      if (!adminSession) {
        return Response.json({ ok: false, error: "Session expired" }, { status: 401 });
      }
      const csrfHeader = request.headers.get("X-CSRF-Token") || "";
      if (csrfHeader !== adminSession.csrfToken) {
        return Response.json({ ok: false, error: "CSRF validation failed" }, { status: 403 });
      }

      if (url.pathname === "/admin/api/r2/list") {
        const cfg = preConfig || (await loadGateConfig(env));
        const r2 = await listR2ModsAndQuota(env, cfg.r2Folders || []);
        return Response.json({ ok: true, r2 });
      }

      if (url.pathname === "/admin/api/r2/create-folder") {
        const body = await request.json().catch(() => ({}));
        const folder = sanitizeFolderName(body?.folder || "");
        if (!folder) return Response.json({ ok: false, error: "Invalid folder name" }, { status: 400 });
        const cfg = preConfig || (await loadGateConfig(env));
        const set = new Set([...(cfg.r2Folders || []), folder]);
        cfg.r2Folders = Array.from(set).sort((a, b) => a.localeCompare(b));
        await saveGateConfig(env, cfg);
        const r2 = await listR2ModsAndQuota(env, cfg.r2Folders);
        return Response.json({ ok: true, folder, r2Folders: cfg.r2Folders, r2 });
      }

      if (url.pathname === "/admin/api/r2/delete-folder") {
        const body = await request.json().catch(() => ({}));
        const folder = sanitizeFolderName(body?.folder || "");
        if (!folder) return Response.json({ ok: false, error: "Invalid folder" }, { status: 400 });
        const inside = await listR2PrefixFiles(env, folder);
        if (inside.length > 0) {
          await env.GATE_R2.delete(inside.map((f) => f.key));
        }
        const cfg = preConfig || (await loadGateConfig(env));
        cfg.r2Folders = (cfg.r2Folders || []).filter((f) => f !== folder);
        for (const pack of Object.values(cfg.items || {})) {
          for (const tr of pack?.tiers || []) {
            if (Array.isArray(tr.r2Folders)) tr.r2Folders = tr.r2Folders.filter((f) => f !== folder);
            if (Array.isArray(tr.r2Files)) tr.r2Files = tr.r2Files.filter((k) => !k.startsWith(folder + "/"));
          }
        }
        await saveGateConfig(env, cfg);
        const r2 = await listR2ModsAndQuota(env, cfg.r2Folders);
        return Response.json({ ok: true, config: cfg, r2 });
      }

      if (url.pathname === "/admin/api/r2/move") {
        const body = await request.json().catch(() => ({}));
        const fromKey = String(body?.fromKey || "");
        const toFolder = sanitizeFolderName(body?.toFolder || "");
        if (!fromKey) return Response.json({ ok: false, error: "Missing source key" }, { status: 400 });
        const baseName = fromKey.split("/").pop() || fromKey;
        const newKey = toFolder ? `${toFolder}/${baseName}` : baseName;
        const cfg = preConfig || (await loadGateConfig(env));
        if (newKey !== fromKey) {
          const oldObj = await env.GATE_R2.get(fromKey);
          if (!oldObj) return Response.json({ ok: false, error: "Source file not found" }, { status: 404 });
          await env.GATE_R2.put(newKey, oldObj.body, { httpMetadata: oldObj.httpMetadata });
          await env.GATE_R2.delete(fromKey);
          for (const pack of Object.values(cfg.items || {})) {
            for (const tr of pack?.tiers || []) {
              if (Array.isArray(tr.r2Files)) {
                tr.r2Files = tr.r2Files.map((k) => (k === fromKey ? newKey : k));
              }
            }
          }
          if (toFolder) {
            const set = new Set([...(cfg.r2Folders || []), toFolder]);
            cfg.r2Folders = Array.from(set).sort((a, b) => a.localeCompare(b));
          }
          await saveGateConfig(env, cfg);
        }
        const r2 = await listR2ModsAndQuota(env, cfg.r2Folders || []);
        return Response.json({ ok: true, newKey, config: cfg, r2 });
      }

      if (url.pathname === "/admin/api/r2/upload-single") {
        const key = sanitizeR2Key(url.searchParams.get("key") || "");
        const incomingBytes = Math.max(0, Number(url.searchParams.get("size") || request.headers.get("content-length") || 0));
        const curQuota = await listR2ModsAndQuota(env, preConfig?.r2Folders || []);
        const existingObj = (curQuota.files || []).find((f) => f.key === key);
        if (!preConfig?.allowR2Overage && (curQuota.usedBytes || 0) - (existingObj?.size || 0) + incomingBytes > R2_SAFE_UPLOAD_CAP_BYTES) {
          return Response.json(
            { ok: false, error: "R2 Free-Tier Kill Switch (9.85 GB): Enable 'Allow >10 GB Paid Overage' in R2 Storage or delete older MODs first." },
            { status: 403 },
          );
        }
        const contentType = url.searchParams.get("type") || "application/octet-stream";
        await env.GATE_R2.put(key, request.body, { httpMetadata: { contentType } });
        return Response.json({ ok: true, key });
      }

      if (url.pathname === "/admin/api/r2/mpu-create") {
        const body = await request.json().catch(() => ({}));
        const key = sanitizeR2Key(body?.key || "");
        const incomingBytes = Math.max(0, Number(body?.size || 0));
        const curQuota = await listR2ModsAndQuota(env, preConfig?.r2Folders || []);
        const existingObj = (curQuota.files || []).find((f) => f.key === key);
        if (!preConfig?.allowR2Overage && (curQuota.usedBytes || 0) - (existingObj?.size || 0) + incomingBytes > R2_SAFE_UPLOAD_CAP_BYTES) {
          return Response.json(
            { ok: false, error: "R2 Free-Tier Kill Switch (9.85 GB): Enable 'Allow >10 GB Paid Overage' in R2 Storage or delete older MODs first." },
            { status: 403 },
          );
        }
        const contentType = String(body?.contentType || "application/octet-stream");
        const mpu = await env.GATE_R2.createMultipartUpload(key, { httpMetadata: { contentType } });
        return Response.json({ ok: true, key: mpu.key, uploadId: mpu.uploadId });
      }

      if (url.pathname === "/admin/api/r2/mpu-part") {
        const key = url.searchParams.get("key") || "";
        const uploadId = url.searchParams.get("uploadId") || "";
        const partNumber = Number(url.searchParams.get("partNumber") || 0);
        if (!key || !uploadId || partNumber < 1) {
          return Response.json({ ok: false, error: "Invalid multipart params" }, { status: 400 });
        }
        const mpu = env.GATE_R2.resumeMultipartUpload(key, uploadId);
        const uploaded = await mpu.uploadPart(partNumber, request.body);
        return Response.json({ ok: true, partNumber: uploaded.partNumber, etag: uploaded.etag });
      }

      if (url.pathname === "/admin/api/r2/mpu-complete") {
        const body = await request.json().catch(() => ({}));
        const { key, uploadId, parts } = body || {};
        if (!key || !uploadId || !Array.isArray(parts)) {
          return Response.json({ ok: false, error: "Invalid complete payload" }, { status: 400 });
        }
        const mpu = env.GATE_R2.resumeMultipartUpload(key, uploadId);
        await mpu.complete(parts);
        return Response.json({ ok: true, key });
      }

      if (url.pathname === "/admin/api/r2/mpu-abort") {
        const body = await request.json().catch(() => ({}));
        if (body?.key && body?.uploadId) {
          const mpu = env.GATE_R2.resumeMultipartUpload(body.key, body.uploadId);
          await mpu.abort().catch(() => {});
        }
        return Response.json({ ok: true });
      }

      if (url.pathname === "/admin/api/r2/delete") {
        const body = await request.json().catch(() => ({}));
        const key = String(body?.key || "");
        if (!key) return Response.json({ ok: false, error: "Missing key" }, { status: 400 });
        await env.GATE_R2.delete(key);
        const cfg = preConfig || (await loadGateConfig(env));
        const r2 = await listR2ModsAndQuota(env, cfg.r2Folders || []);
        return Response.json({ ok: true, r2 });
      }

      if (url.pathname === "/admin/api/clear-logs") {
        const body = await request.json().catch(() => ({}));
        const target = body?.target === "proofs" ? "proofs" : "recent";
        if (env.GATE_KV) {
          await env.GATE_KV.put(target === "proofs" ? KV_DELIVERY_KEY : KV_RECENT_FEED_KEY, "[]");
        }
        return Response.json({ ok: true, cleared: target });
      }

      if (url.pathname === "/admin/api/save-config") {
        const body = await request.json().catch(() => null);
        if (!body || typeof body.items !== "object") {
          return Response.json({ ok: false, error: "Invalid payload" }, { status: 400 });
        }
        const cfg = await loadGateConfig(env);
        const cleanItems = {};
        for (const [rawKey, rawPack] of Object.entries(body.items)) {
          const k = String(rawKey).trim().replace(/[^a-zA-Z0-9_-]/g, "");
          if (!k || !rawPack || typeof rawPack !== "object") continue;
          const cleanTiers = (Array.isArray(rawPack.tiers) ? rawPack.tiers : [])
            .map((t) => {
              if (!t || !t.tierId) return null;
              const driveUrl = String(t.driveUrl || "").trim();
              const cleanExtraLinks = (Array.isArray(t.extraLinks) ? t.extraLinks : [])
                .slice(0, 15)
                .map((ex) => ({
                  label: String(ex?.label || "").trim().slice(0, 80),
                  url: String(ex?.url || "").trim().slice(0, 1000),
                  code: String(ex?.code || "").trim().slice(0, 120),
                }))
                .filter((ex) => ex.url);
              const cleanR2Folders = Array.from(
                new Set(
                  (Array.isArray(t.r2Folders) ? t.r2Folders : [])
                    .map(sanitizeFolderName)
                    .filter(Boolean),
                ),
              ).slice(0, 25);
              const cleanR2Files = Array.from(
                new Set(
                  (Array.isArray(t.r2Files) ? t.r2Files : [])
                    .map((rk) => String(rk || "").trim())
                    .filter(Boolean),
                ),
              ).slice(0, 100);
              const customTitle = String(t.customTitle || "").trim().slice(0, 120);
              const customContent = String(t.customContent || "").trim().slice(0, 5000);
              if (cleanR2Folders.length === 0 && cleanR2Files.length === 0 && !driveUrl && cleanExtraLinks.length === 0 && !customContent) return null;
              return {
                tierId: String(t.tierId).trim(),
                tierName: String(t.tierName || `Tier ${t.tierId}`).trim(),
                minAmountCents: Number(t.minAmountCents || 0),
                r2Folders: cleanR2Folders,
                r2Files: cleanR2Files,
                driveUrl,
                extractCode: String(t.extractCode || "").trim(),
                note: String(t.note || "").trim(),
                extraLinks: cleanExtraLinks,
                customTitle,
                customContent,
              };
            })
            .filter(Boolean);

          cleanItems[k] = {
            enabled: rawPack.enabled !== false,
            title: String(rawPack.title || k).trim(),
            subtitle: String(rawPack.subtitle || "").trim(),
            tiers: cleanTiers,
          };
        }

        if (!cleanItems.default) {
          return Response.json({ ok: false, error: "Default item is required" }, { status: 400 });
        }

        cfg.items = cleanItems;
        cfg.blockedUserIds = Array.isArray(body.blockedUserIds)
          ? Array.from(new Set(body.blockedUserIds.map((s) => String(s).trim()).filter(Boolean)))
          : [];
        const cleanProfiles = { ...(cfg.blockedProfiles || {}) };
        if (body.blockedProfiles && typeof body.blockedProfiles === "object") {
          for (const [uid, prof] of Object.entries(body.blockedProfiles)) {
            const u = String(uid || "").trim();
            if (!u || !prof || typeof prof !== "object") continue;
            cleanProfiles[u] = {
              name: String(prof.name || "").trim().slice(0, 80),
              email: String(prof.email || "").trim().slice(0, 120),
            };
          }
        }
        const activeBanSet = new Set(cfg.blockedUserIds);
        const prunedProfiles = {};
        for (const u of Object.keys(cleanProfiles).slice(0, 500)) {
          if (activeBanSet.has(u)) prunedProfiles[u] = cleanProfiles[u];
        }
        cfg.blockedProfiles = prunedProfiles;
        cfg.allowR2Overage = Boolean(body.allowR2Overage);
        cfg.allowFreeTrial = Boolean(body.allowFreeTrial);
        cfg.dailyModLimit = Math.min(500, Math.max(0, Number(body.dailyModLimit ?? DEFAULT_DAILY_MOD_LIMIT)));
        cfg.dlTtlMinutes = Math.min(1440, Math.max(3, Number(body.dlTtlMinutes || DEFAULT_DL_TTL_MINUTES)));
        cfg.bindDlToIp = body.bindDlToIp !== false;

        await saveGateConfig(env, cfg);
        return Response.json({ ok: true, updatedAt: cfg.updatedAt });
      }

      return Response.json({ ok: false, error: "Unknown endpoint" }, { status: 404 });
    }

    // ==================== 前台会员领链路由 (/, /login, /auth/callback) ====================
    const config = preConfig || (await loadGateConfig(env));

    if (url.pathname === "/" || url.pathname === "/login") {
      const itemKey = url.searchParams.get("item") || "default";
      const pack = config.items?.[itemKey];
      if (!pack) {
        return renderFrontPage(
          lang,
          "404",
          { view: "message", badgeKey: "badge_error", badgeStyle: "deny", titleKey: "not_found_title", descKey: "not_found_desc", detailCode: itemKey },
          { status: 404 },
        );
      }
      if (pack.enabled === false) {
        return renderFrontPage(
          lang,
          pack.title,
          { view: "message", badgeKey: "badge_paused", badgeStyle: "deny", overrideTitle: pack.title, descKey: "paused_desc" },
          { status: 403 },
        );
      }

      if (url.pathname === "/login" || url.searchParams.get("auto") === "1") {
        const state = await createSignedState(stateSecret, "claim", itemKey);
        const authUrl = new URL("https://www.patreon.com/oauth2/authorize");
        authUrl.searchParams.set("response_type", "code");
        authUrl.searchParams.set("client_id", env.PATREON_CLIENT_ID);
        authUrl.searchParams.set("redirect_uri", redirectUri);
        authUrl.searchParams.set("scope", "identity identity[email]");
        authUrl.searchParams.set("state", state);

        return new Response(null, {
          status: 302,
          headers: {
            Location: authUrl.toString(),
            "Cache-Control": "no-store",
            "Set-Cookie": formatCookie(stateCookieName, state, { isHttps, maxAge: 600 }),
          },
        });
      }

      return renderFrontPage(lang, pack.title, {
        view: "landing",
        badgeKey: "badge_verify",
        badgeStyle: "",
        customTitle: pack.title,
        customSubtitle: pack.subtitle || "",
        tiers: (pack.tiers || []).map((t) => t.tierName),
        loginHref: `/login?item=${encodeURIComponent(itemKey)}`,
      });
    }

    if (url.pathname === "/auth/callback") {
      const code = url.searchParams.get("code");
      const state = url.searchParams.get("state") || "";
      const oauthError = url.searchParams.get("error");
      const clearStateHeader = [
        "Set-Cookie",
        formatCookie(stateCookieName, "", { isHttps, maxAge: 0 }),
      ];

      if (oauthError) {
        return renderFrontPage(
          lang,
          "Cancelled",
          { view: "message", badgeKey: "badge_deny", badgeStyle: "deny", titleKey: "cancel_title", descKey: "cancel_desc", detailCode: oauthError, backHref: "/" },
          { status: 400, extraHeaders: [clearStateHeader] },
        );
      }

      if (!code || !state) {
        return renderFrontPage(
          lang,
          "Invalid Request",
          { view: "message", badgeKey: "badge_error", badgeStyle: "deny", titleKey: "missing_title", descKey: "missing_desc", backHref: "/" },
          { status: 400, extraHeaders: [clearStateHeader] },
        );
      }

      const cookieVal = getCookie(cookieHeader, stateCookieName);
      const stateCheck = await verifySignedState(stateSecret, state, cookieVal);
      if (!stateCheck.ok) {
        return renderFrontPage(
          lang,
          "Session Expired",
          { view: "message", badgeKey: "badge_deny", badgeStyle: "deny", titleKey: "expired_title", descKey: "expired_desc", backHref: "/" },
          { status: 403, extraHeaders: [clearStateHeader] },
        );
      }

      const tokenBody = new URLSearchParams({
        code,
        grant_type: "authorization_code",
        client_id: env.PATREON_CLIENT_ID,
        client_secret: env.PATREON_CLIENT_SECRET,
        redirect_uri: redirectUri,
      });

      const tokenResp = await fetch("https://www.patreon.com/api/oauth2/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": userAgent },
        body: tokenBody.toString(),
      });

      if (!tokenResp.ok) {
        return renderFrontPage(
          lang,
          "Code Expired",
          { view: "message", badgeKey: "badge_error", badgeStyle: "deny", titleKey: "code_err_title", descKey: "code_err_desc", backHref: stateCheck.mode === "admin" ? "/admin" : "/" },
          { status: 502, extraHeaders: [clearStateHeader] },
        );
      }

      const tokenJson = await tokenResp.json();

      // 分支 A：创作者登录后台（支持 CREATOR_EMAIL 零数字 ID 安全验证并自动锁死频道 UID）
      if (stateCheck.mode === "admin") {
        const idResp = await fetch(
          "https://www.patreon.com/api/oauth2/v2/identity?fields%5Buser%5D=full_name,email,is_email_verified",
          { headers: { Authorization: `Bearer ${tokenJson.access_token}`, "User-Agent": userAgent } },
        );
        if (!idResp.ok) {
          return renderFrontPage(
            lang,
            "API Error",
            { view: "message", badgeKey: "badge_error", badgeStyle: "deny", titleKey: "api_err_title", descKey: "api_err_desc", backHref: "/admin" },
            { status: 502, extraHeaders: [clearStateHeader] },
          );
        }
        const idJson = await idResp.json();
        const loginUid = String(idJson?.data?.id || "");
        const loginName = idJson?.data?.attributes?.full_name || `Creator#${loginUid}`;
        const loginEmail = String(idJson?.data?.attributes?.email || "").trim();
        const isEmailVerified = idJson?.data?.attributes?.is_email_verified !== false;

        const expectedCreatorId = String(env.CREATOR_USER_ID || config.creatorUserId || "").trim();
        const expectedEmail = String(env.CREATOR_EMAIL || "").trim().toLowerCase();

        let isAuthorizedAdmin = false;
        if (expectedCreatorId) {
          isAuthorizedAdmin = loginUid === expectedCreatorId;
        } else if (expectedEmail) {
          isAuthorizedAdmin = Boolean(isEmailVerified && loginEmail && loginEmail.toLowerCase() === expectedEmail);
        }

        const synced = await syncPatreonCampaignAndTiers(tokenJson.access_token, userAgent);
        if (
          !isAuthorizedAdmin &&
          !expectedCreatorId &&
          !expectedEmail &&
          synced &&
          env.TARGET_CAMPAIGN_ID &&
          synced.campaignId === String(env.TARGET_CAMPAIGN_ID) &&
          synced.creatorUserId === loginUid
        ) {
          isAuthorizedAdmin = true;
        }

        if (!isAuthorizedAdmin) {
          await recordRecentFeedEvent(env, {
            status: "BLOCKED",
            itemKey: "admin",
            userId: loginUid,
            userName: loginName,
            userEmail: loginEmail,
            detailEn: "Unauthorized /admin login attempt (non-owner)",
            ipTag: getClientIpAndCountry(request).tag,
            isCreatorSelf: false,
            creatorUid: expectedCreatorId,
          });
          return renderAdminLoginGate(
            lang,
            "not_owner",
            { name: loginName, uid: loginUid },
            { status: 403, extraHeaders: [clearStateHeader] },
          );
        }

        if (env.GATE_KV) {
          config.creatorUserId = loginUid;
          if (synced) {
            config.campaignId = synced.campaignId;
            config.campaignName = synced.campaignName;
            config.campaignUrl = synced.campaignUrl;
            if (synced.tiers.length > 0) {
              config.knownTiers = synced.tiers;
              if (config.items?.default && (!config.items.default.tiers || config.items.default.tiers.length === 0)) {
                config.items.default.tiers = synced.tiers.map((kt) => ({
                  tierId: kt.tierId,
                  tierName: kt.title,
                  minAmountCents: kt.amountCents,
                  r2Folders: [],
                  r2Files: [],
                  driveUrl: "",
                  extractCode: "",
                  note: "",
                  extraLinks: [],
                  customTitle: "",
                  customContent: "",
                }));
              }
            }
          }
          await saveGateConfig(env, config);
        }

        const session = await createAdminSession(adminSecret, loginUid, loginName);
        const respHeaders = new Headers({ Location: "/admin", "Cache-Control": "no-store" });
        respHeaders.append("Set-Cookie", clearStateHeader[1]);
        respHeaders.append(
          "Set-Cookie",
          formatCookie(adminCookieName, session.cookieValue, {
            isHttps,
            maxAge: Math.floor(ADMIN_TTL_MS / 1000),
          }),
        );
        return new Response(null, { status: 302, headers: respHeaders });
      }

      // 分支 B：前台订户验证领取网盘链接
      const pack = config.items?.[stateCheck.itemKey];
      if (!pack || pack.enabled === false) {
        return renderFrontPage(
          lang,
          "Unavailable",
          { view: "message", badgeKey: "badge_paused", badgeStyle: "deny", titleKey: "not_found_title", descKey: "paused_desc", backHref: "/" },
          { status: 404, extraHeaders: [clearStateHeader] },
        );
      }

      const idUrl = new URL("https://www.patreon.com/api/oauth2/v2/identity");
      idUrl.searchParams.set(
        "include",
        "memberships,memberships.currently_entitled_tiers,memberships.campaign",
      );
      idUrl.searchParams.set("fields[user]", "full_name,email,is_email_verified");
      idUrl.searchParams.set(
        "fields[member]",
        "patron_status,currently_entitled_amount_cents,last_charge_status,is_free_trial,is_gifted",
      );
      idUrl.searchParams.set("fields[tier]", "title,amount_cents");

      const idResp = await fetch(idUrl.toString(), {
        headers: { Authorization: `Bearer ${tokenJson.access_token}`, "User-Agent": userAgent },
      });

      if (!idResp.ok) {
        return renderFrontPage(
          lang,
          "API Busy",
          { view: "message", badgeKey: "badge_error", badgeStyle: "deny", titleKey: "api_err_title", descKey: "api_err_desc", backHref: "/" },
          { status: 502, extraHeaders: [clearStateHeader] },
        );
      }

      const payload = await idResp.json();
      const userId = String(payload?.data?.id || "");
      const userName = payload?.data?.attributes?.full_name || `User#${userId}`;
      const userEmail = payload?.data?.attributes?.email || "";
      const ipInfo = getClientIpAndCountry(request);

      const envBlocked = String(env.BLOCKED_USER_IDS || "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const blockedSet = new Set([...(config.blockedUserIds || []), ...envBlocked]);

      const creatorId = String(env.CREATOR_USER_ID || config.creatorUserId || "");

      // 被封禁账号：写入最近 100 条实时拦截动态（不进入 90 天成功发放存证库）
      if (blockedSet.has(userId)) {
        await recordRecentFeedEvent(env, {
          status: "BLOCKED",
          itemKey: stateCheck.itemKey,
          userId,
          userName,
          userEmail,
          detailEn: "Blocked by creator UID blocklist",
          ipTag: ipInfo.tag,
          isCreatorSelf: false,
          creatorUid: creatorId,
        });
        return renderFrontPage(
          lang,
          "Restricted",
          { view: "message", badgeKey: "badge_deny", badgeStyle: "deny", titleKey: "blocked_title", descKey: "blocked_desc", detailCode: `UID: ${userId}` },
          { status: 403, extraHeaders: [clearStateHeader] },
        );
      }

      const isCreatorSelf = Boolean(creatorId && userId === creatorId);
      const targetCampId = String(env.TARGET_CAMPAIGN_ID || config.campaignId || "");

      let unlockedRewards = [];
      let reasonKey = "reason_inactive";
      let reasonVars = {};

      if (isCreatorSelf) {
        unlockedRewards = pack.tiers || [];
      } else {
        const included = Array.isArray(payload.included) ? payload.included : [];
        const member = included.find((item) => {
          if (item.type !== "member") return false;
          if (!targetCampId) return true;
          const campId = item?.relationships?.campaign?.data?.id;
          return !campId || String(campId) === targetCampId;
        });

        if (!member) {
          reasonKey = "reason_not_member";
        } else {
          const attrs = member.attributes || {};
          const patronStatus = attrs.patron_status ?? null;
          const chargeStatus = attrs.last_charge_status ?? null;
          const isFreeTrial = Boolean(attrs.is_free_trial);
          const isGifted = Boolean(attrs.is_gifted);
          const amountCents = Number(attrs.currently_entitled_amount_cents || 0);

          const tierRels = Array.isArray(member?.relationships?.currently_entitled_tiers?.data)
            ? member.relationships.currently_entitled_tiers.data
            : [];
          const userTierIds = new Set(tierRels.map((t) => String(t.id)));
          const badCharges = new Set(["Declined", "Fraud", "Refunded", "Refunded by Patreon"]);

          if (isFreeTrial && !config.allowFreeTrial) {
            reasonKey = "reason_free_trial";
          } else if (badCharges.has(chargeStatus || "")) {
            reasonKey = "reason_bad_charge";
            reasonVars = { status: chargeStatus };
          } else if (patronStatus !== "active_patron" && !isGifted) {
            reasonKey = patronStatus === "declined_patron" ? "reason_declined" : "reason_inactive";
          } else {
            unlockedRewards = (pack.tiers || []).filter(
              (t) =>
                userTierIds.has(String(t.tierId)) ||
                (typeof t.minAmountCents === "number" &&
                  t.minAmountCents > 0 &&
                  amountCents >= t.minAmountCents),
            );
            if (unlockedRewards.length === 0) {
              reasonKey = "reason_wrong_tier";
            }
          }
        }
      }

      // 拦截未达标请求：展示在「最近 100 条实时与拦截动态」（满 100 自动淘汰，不长期占空间），但绝不写入 90 天纯英文成功发放存证库！
      if (unlockedRewards.length === 0) {
        const blockReasonEnMap = {
          reason_not_member: "Not a member of this Patreon campaign",
          reason_free_trial: "7-day Free Trial blocked by creator policy",
          reason_bad_charge: `Payment failed or refunded (${reasonVars.status || "Abnormal"})`,
          reason_declined: "Active pledge payment declined (declined_patron)",
          reason_inactive: "No active paid membership (Free $0 follower or former patron)",
          reason_wrong_tier: "Subscribed tier does not include this reward item",
        };
        await recordRecentFeedEvent(env, {
          status: "BLOCKED",
          itemKey: stateCheck.itemKey,
          userId,
          userName,
          userEmail,
          detailEn: blockReasonEnMap[reasonKey] || "Access Denied",
          ipTag: ipInfo.tag,
          isCreatorSelf: false,
          creatorUid: creatorId,
        });
        return renderFrontPage(
          lang,
          "Access Denied",
          {
            view: "denied",
            badgeKey: "badge_deny",
            badgeStyle: "deny",
            userName,
            userId,
            reasonKey,
            reasonVars,
            campaignUrl: config.campaignUrl || env.CREATOR_CAMPAIGN_URL || "https://www.patreon.com",
          },
          { status: 403, extraHeaders: [clearStateHeader] },
        );
      }

      // 成功发放（DELIVERED）：写入「最近 100 条实时动态」；仅非创作者本人的真实付费订户才写入「90 天纯英文成功发放存证库」！
      const ttlMins = Number(config.dlTtlMinutes || DEFAULT_DL_TTL_MINUTES);
      const bindIp = config.bindDlToIp !== false;
      const nowMs = Date.now();

      // Pre-fetch each unique unlocked R2 folder in parallel (1 fast R2 list call per folder, even for 100+ MODs!)
      const uniqueUnlockedFolders = new Set();
      for (const r of unlockedRewards) {
        for (const fd of Array.isArray(r.r2Folders) ? r.r2Folders : []) {
          if (fd) uniqueUnlockedFolders.add(fd);
        }
      }
      const folderCache = new Map();
      await Promise.all(
        Array.from(uniqueUnlockedFolders).map(async (fd) => {
          folderCache.set(fd, await listR2PrefixFiles(env, fd));
        }),
      );

      let primaryUrl = "";
      let totalExtraLinks = 0;
      let hasCustomText = false;
      let totalR2Delivered = 0;
      const seenR2Keys = new Set(); // Deduplicates shared folders across Basic + VIP tiers!
      const summaryTags = [];
      const enrichedRewards = [];

      for (const r of unlockedRewards) {
        const tierCandidates = [];
        for (const fd of Array.isArray(r.r2Folders) ? r.r2Folders : []) {
          summaryTags.push(`Folder:${fd}/`);
          for (const fObj of folderCache.get(fd) || []) {
            tierCandidates.push({ key: fObj.key, size: fObj.size, uploaded: fObj.uploaded });
          }
        }
        for (const rk of Array.isArray(r.r2Files) ? r.r2Files : []) {
          if (seenR2Keys.has(rk)) continue;
          const headMeta = await env.GATE_R2.head(rk);
          if (headMeta) {
            const upIso = headMeta.uploaded instanceof Date ? headMeta.uploaded.toISOString() : String(headMeta.uploaded || "");
            tierCandidates.push({ key: rk, size: Number(headMeta.size || 0), uploaded: upIso });
            summaryTags.push(rk);
          }
        }

        const r2Downloads = [];
        for (const cand of tierCandidates) {
          if (seenR2Keys.has(cand.key)) continue;
          seenR2Keys.add(cand.key);
          const { folder, fileName } = splitR2KeyFolder(cand.key);
          const signedUrl = await createSignedR2Url(dlSecret, cand.key, userId, ipInfo.ip, ttlMins, bindIp);
          const upMs = Date.parse(cand.uploaded || "") || 0;
          r2Downloads.push({
            key: cand.key,
            folder,
            name: fileName || cand.key,
            sizeHuman: formatBytesHuman(cand.size),
            uploaded: cand.uploaded,
            isNew: upMs > 0 && nowMs - upMs <= NEW_BADGE_WINDOW_MS,
            url: signedUrl,
          });
          totalR2Delivered += 1;
        }

        if (r.driveUrl) primaryUrl = r.driveUrl;
        else if (!primaryUrl && Array.isArray(r.extraLinks) && r.extraLinks[0]?.url) primaryUrl = r.extraLinks[0].url;
        if (Array.isArray(r.extraLinks)) totalExtraLinks += r.extraLinks.length;
        if (r.customContent) hasCustomText = true;
        enrichedRewards.push({ ...r, r2Downloads });
      }

      const perkNotesEn = [];
      if (totalExtraLinks > 0) perkNotesEn.push(`+${totalExtraLinks} extra link(s)`);
      if (hasCustomText) perkNotesEn.push("+custom perks");
      const uniqueSummaryTags = Array.from(new Set(summaryTags));
      const baseSummaryEn =
        uniqueSummaryTags.length > 0
          ? `R2:[${uniqueSummaryTags.join(", ")}, ${totalR2Delivered} file(s)] (${ttlMins}m${bindIp ? ", IP-bound" : ""})${primaryUrl ? " + " + primaryUrl : ""}`
          : primaryUrl || "[Custom Perks Only]";
      const deliveredSummaryEn = baseSummaryEn + (perkNotesEn.length > 0 ? ` (${perkNotesEn.join(", ")})` : "");

      const unlockedTiersEn = isCreatorSelf
        ? "Creator Owner (Preview)"
        : unlockedRewards.map((r) => `${r.tierId} (${r.tierName})`).join(" + ");

      const logTasks = [
        recordRecentFeedEvent(env, {
          status: "DELIVERED",
          itemKey: stateCheck.itemKey,
          userId,
          userName,
          userEmail,
          detailEn: unlockedTiersEn,
          deliveredUrl: deliveredSummaryEn,
          ipTag: ipInfo.tag,
          isCreatorSelf,
          creatorUid: creatorId,
        }),
      ];
      if (!isCreatorSelf) {
        logTasks.push(
          recordEnglishDelivery(env, {
            userId,
            userName,
            userEmail,
            isCreatorSelf: false,
            creatorUid: creatorId,
            campaignId: targetCampId,
            itemKey: stateCheck.itemKey,
            unlockedTiersEn,
            deliveredUrl: deliveredSummaryEn,
            ipTag: ipInfo.tag,
          }),
        );
      }
      await Promise.all(logTasks);

      return renderFrontPage(
        lang,
        pack.title,
        {
          view: "success",
          badgeKey: "badge_ok",
          badgeStyle: "ok",
          userName,
          userId,
          userEmail,
          isCreatorPreview: isCreatorSelf,
          tierNamesJoined: unlockedRewards.map((t) => t.tierName).join(" + "),
          rewards: enrichedRewards,
          primaryDriveUrl: primaryUrl,
          dlTtlMinutes: ttlMins,
          bindDlToIp: bindIp,
        },
        { status: 200, extraHeaders: [clearStateHeader] },
      );
    }

    return new Response("Not Found", { status: 404 });
  },
};
