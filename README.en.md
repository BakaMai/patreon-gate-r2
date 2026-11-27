# 🗄️ Patreon Gate R2

**Zero-Database Patreon OAuth 2.0 Gate + Built-in Free 10GB Cloudflare R2 MOD Hosting & Self-Destructing IP-Bound Links**

[🇨🇳 简体中文说明](./README.md) | [🇺🇸 English Guide](./README.en.md)

---

## ✨ Key Highlights

- **💰 10.00 GB Free R2 Storage + \$0 Global Bandwidth + 9.85 GB Hard Kill Switch**: Store ~80–150 MOD archives (`30–150 MB` each) with full-speed global downloads and zero egress fees. Built-in client & server `9.85 GB` hard ceiling guarantees **\$0.00** monthly bills (you can verify Cloudflare R2 with your own PayPal — no credit card required).
- **📁 One-Time Folder Binding & 15 MB Chunked Multipart Upload**: Create R2 folders (e.g. `BASIC`, `VIP`) and bind a folder to a Patreon tier once — future MODs dropped into that folder unlock automatically with a `NEW` badge. Archives over 15 MB automatically upload in 15 MB resumable chunks.
- **🔥 Self-Destructing IP-Bound Links + Instant Blocklist Revocation + 24h Anti-Scraping Cap**:
  - Minimal Patreon OAuth 2.0 scope (`identity + identity[email]` — never reads subscribers' other creator memberships);
  - Personal HMAC-signed `/dl/*` URLs locked to client IP with `HTTP 206 Range` resume support;
  - Visual Blocklist Manager (`UID + Name + Email`, dropdown picker, drag-select batch unban) that **revokes active download links immediately**;
  - Configurable 24-hour distinct-MOD download cap per user (default `20`, Range resumes unaffected).
- **🎁 Extra Tier Perks + 90-Day English Dispute Proofs + 5 Languages**: Automatic browser `Accept-Language` detection (`en`, `zh-CN`, `zh-TW`, `ja`, `ko` — zero tracking/language cookies) and 90-day English CSV delivery proofs for Patreon Support chargeback disputes.

---

## ⚡ One-Click Auto-Setup & Lossless Upgrades

### Option A: Windows Zero-Dependency GUI Installer (`OneClick-Setup.bat`) ⭐ Recommended
1. Click **`Code → Download ZIP`**, extract the folder, and open **[`【先看我】图文保姆级3分钟开通教程.html`](./【先看我】图文保姆级3分钟开通教程.html)** (offline illustrated guide) or double-click **[`OneClick-Setup.bat`](./OneClick-Setup.bat)**.
2. Use the 3 quick buttons to activate free R2, generate a pre-scoped Cloudflare API token, and copy your Patreon `Client ID` & `Client Secret`.
3. Click Deploy — `GATE_KV`, `GATE_R2`, and encrypted Secrets are provisioned automatically in 5 seconds!
4. **1-Click Returning User Upgrade**: Future versions upgrade losslessly in 3 seconds via the **Upgrade** banner (preserving all Secrets, KV config, and R2 files via Windows DPAPI + Cloudflare `{ type: "inherit" }`).

### Option B: Official "Deploy to Cloudflare" Web Button
[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/BakaMai/patreon-gate-r2)

---

## 🌐 Custom Domain (Optional, Zero Code Changes)

1. In Cloudflare Worker **Settings → Domains & Routes**, add your **Custom Domain** (e.g. `dl.yourdomain.com`).
2. Add `https://dl.yourdomain.com/auth/callback` to **Redirect URIs** in your [Patreon Developer Portal](https://www.patreon.com/portal/registration/register-clients).

---

## 📄 License & Disclaimer

- Released under the [MIT License](./LICENSE).
- *Disclaimer: Independent community open-source tool; not affiliated with Patreon, Inc.*
