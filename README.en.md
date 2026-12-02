# 🗄️ Patreon Gate R2

**Zero-Database Patreon OAuth 2.0 Gate + Built-in Free 10GB Cloudflare R2 MOD Hosting & Self-Destructing IP-Bound Links**

[🇨🇳 简体中文图文保姆级教程 (11 Screenshots)](./README.md) | [🇺🇸 English Guide](./README.en.md) | **[📦 Download Latest Windows 1-Click Pack (ZIP)](https://github.com/BakaMai/patreon-gate-r2/releases/latest/download/Patreon-Gate-R2-Beta.zip)**

---

## ✨ Key Highlights

- **💰 First 10.00 GB Free Forever + \$0 Global Bandwidth + Optional \$0.015/GB-mo Overage Toggle**: Built-in `9.85 GB` Free-Tier Kill Switch guarantees **\$0.00** monthly bills by default (you can verify R2 using your own PayPal — no credit card required). Need more than 10 GB? Check **`Allow >10 GB Paid Overage ($0.015/GB-mo)`** in the R2 header to unlock unlimited capacity for just **\$0.15 per extra 10 GB/month**!
- **📁 One-Time Folder Binding & 15 MB Chunked Multipart Upload**: Create R2 folders (e.g. `BASIC`, `HIGH`) and bind them to Patreon tiers once (e.g. Basic tier -> `BASIC/`, Advanced tier -> `BASIC/ + HIGH/`). Future MODs dropped into a folder unlock automatically with a `NEW` badge. Files over 15 MB upload in resumable 15 MB chunks.
- **🛡️ Minimal-Scope OAuth 2.0 + Reversible Visual Blocklist + 24h Anti-Scraping Cap**:
  - Requests only `identity + identity[email]` (never reads subscribers' other creator memberships);
  - Personal HMAC-signed `/dl/*` URLs (15-min expiry, optional IP lock that locks only the temporary link — subscribers who change networks/VPNs simply re-verify on the home page);
  - Visual Blocklist Manager (`UID + Name + Email`, dropdown picker, single `🔓 Unblock` or mouse drag-select batch unblock) that revokes active download links immediately.

---

## 📸 Quick Visual Walkthrough

### 1. One-Click Windows Installer (`OneClick-Setup.bat`)
1. Click **`Code → Download ZIP`**, extract the folder, and run **`OneClick-Setup.bat`**.
2. Click **①** to activate free R2 (PayPal supported), **②** to create a pre-scoped Cloudflare API token, paste it into Row 1, and click **`🔗 Pre-generate Callback URL`** to copy your real `https://<your-worker>.<subdomain>.workers.dev/auth/callback` URL!
3. Click **③** to create an OAuth v2 Client at [Patreon Developer Portal](https://www.patreon.com/portal/registration/register-clients), paste your `.workers.dev/auth/callback` URL into **Redirect URIs**, and copy **Row 4 (`Client ID` — plain text line without copy button)** and **Row 5 (`Client Secret` — first masked box)** (**never** paste `Creator's Access Token`!):

![Patreon Client ID vs Secret](./docs/tutorial-assets/07-patreon-keys-4-5.jpg)

4. Enter your Patreon login email in Row 6 and click Deploy! (Future updates take 1 click via the top **Lossless Upgrade** banner).

### 2. First-Time `/admin` Setup in 4 Steps
1. **Sync Tiers**: Click **`🔄 Sync Tiers`** at top-right to pull your Patreon tiers.
2. **Create Folders**: Click **`＋ New Folder`** in R2 Storage (one folder per tier, e.g. `BASIC`, `HIGH`).
3. **Bind Folders to Tiers & Save**: Attach `BASIC/` to your Basic tier and `BASIC/ + HIGH/` to your High tier, then click **`💾 Save`**.
4. **Drop MODs into Folders**: Select a folder tab and drag `.zip` / `.7z` / `.rar` archives into the upload box — future uploads into bound folders go live automatically!

![Bind R2 Folders to Tiers](./docs/tutorial-assets/10-admin-bind-folders.png)

---

## 🌐 Custom Domain & Deploy Button

- **Custom Domain**: Add a Custom Domain (e.g. `dl.yourdomain.com`) under Cloudflare Worker **Settings → Domains & Routes**, then add `https://dl.yourdomain.com/auth/callback` to Patreon **Redirect URIs** — zero code or env changes needed.
- **Web Deploy Alternative**: [![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/BakaMai/patreon-gate-r2)

---

## 📄 License & Disclaimer

- Released under the [MIT License](./LICENSE).
- *Disclaimer: Independent community open-source tool; not affiliated with Patreon, Inc.*
