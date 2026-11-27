import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

const i18nSrc = fs
  .readFileSync(path.join(rootDir, "src", "i18n.mjs"), "utf8")
  .replace(/\r\n/g, "\n")
  .replace(/^export\s+(const|function)\s+/gm, "$1 ");

const indexSrc = fs
  .readFileSync(path.join(rootDir, "src", "index.mjs"), "utf8")
  .replace(/\r\n/g, "\n")
  .replace(/^import\s+\{[^}]+\}\s+from\s+"\.\/i18n\.mjs";\s*\n+/m, "");

const banner = `/**
 * patreon-gate-r2 (Single-File Cloudflare Worker + R2 Edition)
 * Zero-Database Patreon OAuth 2.0 Gate + Built-in Free 10GB R2 MOD Hosting & Self-Destructing IP-Bound Links
 * Repository: https://github.com/BakaMai/patreon-gate-r2
 * License: MIT
 *
 * Zero-Code Web Deployment:
 * 1. Paste this entire file into your Cloudflare Worker web editor & click Deploy.
 * 2. Bind a Workers KV namespace named: GATE_KV
 * 3. Bind an R2 Bucket named: GATE_R2
 * 4. In Settings -> Variables and Secrets, add 3 Secrets:
 *    - PATREON_CLIENT_ID
 *    - PATREON_CLIENT_SECRET
 *    - CREATOR_EMAIL
 */
`;

const combined = `${banner}\n${i18nSrc.trim()}\n\n${indexSrc.trim()}\n`;
const outPath = path.join(rootDir, "worker.js");
fs.writeFileSync(outPath, combined, "utf8");
console.log(`Built single-file worker.js (${Buffer.byteLength(combined, "utf8")} bytes)`);
