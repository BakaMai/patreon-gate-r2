# 🗄️ Patreon Gate R2 (Standard Edition)

**自带 10GB 免费不限速云盘 · 免改密码 · 15分钟绑 IP 自毁直链的 Patreon 会员发放系统（Cloudflare Workers + R2 版）**

[🇨🇳 简体中文说明](./README.md) | [🇺🇸 English Guide](./README.en.md)

> 💡 **版本选择提示**：
> - 如果你不想上传文件、只想继续用现有的百度网盘 / `nahida.live` / Google Drive 套一层防爬虫门禁 👉 请使用极简版 **[`patreon-gate-lite`](https://github.com/BakaMai/patreon-gate-lite)**。
> - 如果你不想每年花钱开网盘 VIP，也不想天天手动改提取码防泄露 👉 **用本仓库 `patreon-gate-r2`！** 多借用 Cloudflare 一个免费的 **R2 存储桶（10GB 免费空间 + 全球下载 \$0 流量费）**，直接在网页后台拖拽上传 MOD，自动签发“绑死本人 IP + 15 分钟自毁”的高速直链！

---

## ✨ 相比传统网盘的降维打击优势

1. **💰 10.00 GB 永久免费存储 + 全球 \$0 流量费（不限速！）**
   - 按单个角色 MOD 约 `30 ~ 150 MB` 计算，10GB 免费空间足够同时存放 **80 ~ 150 个 MOD 作品包**；无论多少会员下载多少次，Cloudflare R2 的公网下行流量费全部为 **\$0**，且满速直下，没有 MEGA 那种“流量超限卡 5 小时”的烦恼。
2. **🔥 免设密码、转发即废（绑死当前 IP + 限时自毁直链）**
   - 会员通过 Patreon OAuth 2.0 验证的瞬间，系统现场为他签发一条**仅限本人当前 IP、默认 15 分钟后自动作废**的专属下载直链（支持断点续传与 IDM 分片加速）。
   - **没有“一键转存到我网盘”按钮**；内鬼就算把直链复制发进 QQ/Telegram 群或 `pawchive`，别人点开因 IP 不符当场返回 **`403 拒绝访问`**，创作者一辈子无需手动改提取码！
3. **📤 管理员后台自带「R2 剩余空间仪表盘 + 大文件分片拖拽上传 + MOD 库管理」**
   - **实时剩余容量条**：直观显示已用空间、**免费剩余可用空间（精确对照 10.00 GB 免费线）**、已存 MOD 数与剩余可存估算；
   - **突破免费版 100MB 上传限制**：超过 15MB 的大体积 MOD（如 150MB、500MB）自动切成 15MB 分片流式直传并带实时进度条；
   - **可视化绑定与释放空间**：后台一键查看每个 MOD 绑定在哪个赞助档位，旧作品可随时一键删除释放免费空间。
4. **🎁 完整保留全套高阶能力**
   - 支持同一档位关联多个 R2 文件 + 外部备用网盘混合发放 + **高档位自定义专属福利区**；
   - **双轨日志**：最近 100 条实时发链与拦截连登机器人雷达 + **90 天独立纯英文成功发放存证库**（一键导出 CSV 应对恶意退订申诉）；
   - 前后台均支持 **简中 / 繁中 / English / 日本語 / 한국어** 5 国语言秒切。

---

## ⚡ 零经验作者专属：两种「全自动一键配置」方式（免手动绑库！）

> 前提：请先自行注册并登录好你的 **Cloudflare 账号**，并在 [Patreon 开发者页面](https://www.patreon.com/portal/registration/register-clients) 点 `Create Client` 领好前两行 `Client ID` 与 `Client Secret`。

### 方式 A：Windows 本地双击《OneClick-Setup.bat》图形配置器 ⭐ 最推荐小白使用
无需安装任何编程环境（利用 Win10/11 系统自带组件运行）：
1. 在本页面右上角点 `Code → Download ZIP` 下载解压到电脑；
2. 双击运行根目录下的 **[`OneClick-Setup.bat`](./OneClick-Setup.bat)** 弹出中文可视化窗口；
3. 点窗口上的 **「① 点此打开 Cloudflare 生成配置令牌」**（权限已为您自动勾选好，点确认复制即可）；
4. 填好令牌、Patreon 的两串码和你的 Patreon 邮箱，点 **「⚡ 开始一键全自动创建存储并上线」**——**5 秒自动建好 `GATE_KV`、`GATE_R2` 云盘桶、加密机密并自动把回调地址复制进剪贴板**！

### 方式 B：Cloudflare 官方网页一键部署按钮（适合仓库公开后使用）
[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/BakaMai/patreon-gate-r2)

点击上方橙色按钮，Cloudflare 官方向导会自动创建绑定存储并弹出 3 个密钥输入框，填完点 Deploy 即可上线，最后记得把生成的 `https://你的域名/auth/callback` 填回 Patreon 开发者页的 `Redirect URIs`！

---

## 🛠️ 备选：纯手动网页分步部署教程（无需安装任何软件）

> ⚠️ **关于 R2 开通提示**：Cloudflare 首次启用 R2 功能时要求在账号里绑定一张银行卡/PayPal 做实名防滥用验证，但只要存储总体积不超过 **10.00 GB**（后台有醒目剩余空间进度条），**账单永远是 \$0.00**！

### 第 1 步：在 Cloudflare 创建 1 个 KV 和 1 个 R2 存储桶（1 分钟）
1. 登录你的 [Cloudflare 控制台](https://dash.cloudflare.com/)。
2. **创建 KV**：左侧点 **Storage & Databases → KV → Create a namespace**，起名如 `patreon-gate-kv` 并创建。
3. **创建 R2 云盘桶**：左侧点 **R2 Object Storage → Create bucket**，起名如 `my-patreon-mods`，保持默认点 **Create bucket**。

### 第 2 步：新建空白 Worker 并粘贴单文件代码（1 分钟）
1. 左侧点击 **Workers & Pages → Create → Create Worker**，起个名字点 **Deploy**。
2. 点右上角 **Edit code**，删空里面的默认代码，把本仓库的 **[`worker.js`](./worker.js)** 全部复制粘贴进去，点击右上角 **Deploy**。

### 第 3 步：绑定 `GATE_KV` 与 `GATE_R2`（1 分钟）
1. 回到 Worker 管理页 → **Settings（设置） → Bindings（绑定）**。
2. 点 **+ Add → KV Namespace**：变量名严格填 **`GATE_KV`**，选刚才建的 KV。
3. 再点 **+ Add → R2 Bucket**：变量名严格填 **`GATE_R2`**，选刚才建的 R2 存储桶。
4. 打开你的 Worker 网址（国内受众较多建议绑定你自己的二级域名如 `dl.你的域名.com`），在中文向导页点击 **「复制」** 按钮复制好你的回调网址 `https://你的域名/auth/callback`。

### 第 4 步：去 Patreon 领钥匙并锁入 Cloudflare 保险箱（2 分钟）
1. 打开 Patreon 官方开发者页：**https://www.patreon.com/portal/registration/register-clients**
2. 点 **Create Client**（API Version 选 `2`），把刚才复制的 `https://你的域名/auth/callback` 填入 **Redirect URIs** 并按回车保存。
3. 展开复制前两行 **`Client ID`** 和 **`Client Secret`**（⛔ **严禁复制下面两行 `Creator's Access Token`！**）。
4. 回到 Cloudflare Worker 的 **Settings → Variables and Secrets**，点 3 次 **+ Add**，类型全选 **`Secret`（加密机密）**：
   - `PATREON_CLIENT_ID` → 粘贴第 1 行 Client ID
   - `PATREON_CLIENT_SECRET` → 粘贴第 2 行 Client Secret（保存后变 `••••••••` 永久隐藏防盗）
   - `CREATOR_EMAIL` → 填写你自己登录 Patreon 的邮箱

### 第 5 步：登录 `/admin` 拖拽上传 MOD 开始发放！
打开 **`https://你的域名/admin`** 用创作者 Patreon 一键登录：
1. 把本地打包好的 `.zip` / `.7z` 拖进顶部的 **「📤 拖拽 MOD 压缩包上传」** 虚线框；
2. 在下方对应赞助档位的蓝色下拉框里点选刚上传的 MOD 文件，点右上角 **「💾 保存全部设置」** 即可！

---

## 🛠️ 开发者本地模拟测试（可选）

内置了零依赖的本地 KV + 本地磁盘 R2 分片上传/流式 Range 下载模拟器（端口默认 `8788`）：

```bash
cp .dev.vars.example .dev.vars
npm start
# 修改 src/ 后重新生成单文件 worker.js：
npm run build
```

---

## 📄 开源协议与免责声明

- 基于 [MIT License](./LICENSE) 免费开源。
- *Disclaimer: Independent open-source community tool; not affiliated with, endorsed by, or sponsored by Patreon, Inc.*
