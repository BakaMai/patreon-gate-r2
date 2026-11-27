# 🗄️ Patreon Gate R2 (Standard Edition)

**Zero-Database Patreon OAuth 2.0 Gate + Built-in Free 10GB Cloudflare R2 MOD Hosting & Self-Destructing IP-Bound Links**

[🇨🇳 简体中文说明](./README.md) | [🇺🇸 English Guide](./README.en.md)

---

## ✨ Why Patreon Gate R2?

- **💰 10.00 GB Free R2 Storage + $0 Global Bandwidth**: Store ~80–150 MOD packages (`30–150 MB` each) for free with full-speed global downloads and zero egress fees.
- **🔥 Zero Passwords to Rotate — Self-Destructing IP-Bound Links**: Verified subscribers receive personal HMAC-signed download URLs locked to their current IP address that expire automatically in 15 minutes (with full `HTTP 206 Range` resume/IDM support and no "Import to My Drive" button).
- **📤 Built-in Admin MOD Manager & 10GB Quota Meter**:
  - Live visual storage meter showing used space, **exact remaining free capacity out of 10.00 GB**, file count, and estimated MOD capacity remaining;
  - Drag-and-drop multi-file uploader with automatic **15 MB chunked multipart upload** (smoothly bypassing Cloudflare Free Plan's 100 MB single-request cap for 150 MB–500 MB+ archives!).
- **🎁 Custom High-Tier Perks + Dual-Track Logging + 5 Languages**: Includes EN / zh-CN / zh-TW / JA / KO instant switching, rolling 100-event bot/rapid-login radar, and 90-day pure English delivery proofs for Patreon Support disputes.

---

## ⚡ Zero-Experience One-Click Auto-Setup (2 Easy Ways)

> Prerequisite: Register your own **Cloudflare account** and create an OAuth Client (API v2) at [Patreon Developer Portal](https://www.patreon.com/portal/registration/register-clients) to get your `Client ID` and `Client Secret`.

### Option A: Official "Deploy to Cloudflare" Web Button
[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/BakaMai/patreon-gate-r2)

Automatically provisions `GATE_KV` + `GATE_R2` bucket and prompts for your 3 encrypted secrets in one guided web screen! Afterwards, paste your `https://<your-domain>/auth/callback` into Patreon's `Redirect URIs`.

### Option B: Windows Zero-Dependency GUI Configurator (`OneClick-Setup.bat`)
Download ZIP → extract → double-click **[`OneClick-Setup.bat`](./OneClick-Setup.bat)** on Windows 10/11 (no Node.js or CLI required). Click button ① to generate a pre-scoped Cloudflare token, fill in the form, and click Deploy!

---

## 🛠️ Manual Browser Setup (Zero Software Required)

1. **Create KV & R2**: In [Cloudflare Dashboard](https://dash.cloudflare.com/), create 1 **KV Namespace** and 1 **R2 Bucket**.
2. **Deploy `worker.js`**: Create a new Worker → **Edit code** → paste **[`worker.js`](./worker.js)** → **Deploy**.
3. **Bind `GATE_KV` & `GATE_R2`**: Under Worker **Settings → Bindings**, bind your KV as **`GATE_KV`** and your R2 bucket as **`GATE_R2`**. Open your Worker URL and copy the displayed `/auth/callback` Redirect URI.
4. **Register Patreon Client**: At `https://www.patreon.com/portal/registration/register-clients` (API v2), add your Redirect URI and copy **only** `Client ID` and `Client Secret`.
5. **Add 3 Secrets**: Under Worker **Settings → Variables and Secrets**, add 3 **`Secret`** entries: `PATREON_CLIENT_ID`, `PATREON_CLIENT_SECRET`, and `CREATOR_EMAIL`.

Sign in at **`https://<your-domain>/admin`**, drag & drop your `.zip` / `.7z` MODs into R2, select them under each tier, and click **Save All Changes**!

---

## 📄 License & Disclaimer

- Released under the [MIT License](./LICENSE).
- *Disclaimer: Independent community open-source tool; not affiliated with Patreon, Inc.*
