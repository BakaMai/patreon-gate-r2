# 🗄️ Patreon Gate R2

**自带 10GB 免费不限速云盘 · 免改解压密码 · 15分钟绑 IP 自毁直链的 Patreon 会员发放系统（Cloudflare Workers + R2 开源版）**

[🇨🇳 简体中文说明](./README.md) | [🇺🇸 English Guide](./README.en.md)

> 💡 **核心定位**：
> 不用每年花钱开第三方网盘 VIP，也不用天天手动改提取码防泄露！借用 Cloudflare 官方赠送的 **R2 存储桶（10.00 GB 永久免费空间 + 全球下载 \$0 流量费 + 9.85 GB 自动防超额硬拉闸）**，直接在网页后台按档位文件夹拖拽上传 MOD，自动为付费会员签发“绑死本人 IP + 15 分钟自毁”的高速直链！

---

## ✨ 核心功能亮点

1. **💰 10.00 GB 永久免费存储 + 全球 \$0 流量费 + 9.85 GB 自动防扣费拉闸**
   - 按单个角色 MOD 约 `30 ~ 150 MB` 计算，10GB 免费空间足够同时存放 **80 ~ 150 个 MOD 作品包**；公网下行流量费全部为 **\$0**，满速直下，无任何限速烦恼。
   - **双重硬拉闸保护**：前后端内置 `9.85 GB` 免费安全线硬拦截，容量接近 10GB 上限时自动拒绝新上传并提醒清理旧包，确保账单永远为 **\$0.00**（开通 R2 时直接绑定自己的 PayPal 即可，无需信用卡）。
2. **📁 一劳永逸「按档位文件夹自动同步」+ 大文件分片上传**
   - 后台建好档位文件夹（如 `BASIC`、`VIP`）并绑定给对应赞助档位后，**日后发新作品只需把压缩包拖进对应文件夹即可自动对会员生效（带 `NEW` 角标）**，无需每次手动勾选。
   - 超过 15MB 的大体积压缩包（150MB ~ 500MB+）自动切成 15MB 分片流式上传并带实时进度条，轻松突破免费版单次请求上限。
3. **🔥 免设密码、转发即废 + 拉黑秒断直链 + 24h 防爬虫限额**
   - 会员通过 Patreon OAuth 2.0 最小权限（仅 `identity + identity[email]`，绝不窥探其他订阅列表）验证后，现场签发绑定本人当前 IP、15 分钟自动作废的直链（支持 `HTTP 206 Range` 断点续传与 IDM 加速）。
   - **可视化黑名单管理**：支持从近期会员下拉选人、搜邮箱/UID 一键拉黑、鼠标拖选批量解封；**拉黑瞬间连已签发未过期的下载直链也会立即 `403` 失效**。
   - 内置单账号 **24 小时不同作品下载上限**（默认 20 个，断点续传不计次），防止共享号脚本一次性搬空全库。
4. **🎁 附加福利区 + 90 天纯英文抗拒付存证 + 5 国语言自适应**
   - 支持同一档位关联多个 R2 文件夹/文件 + 备用外部网盘 + 私密群口令区；
   - 自动根据浏览器 `Accept-Language` 识别 **简中 / 繁中 / English / 日本語 / 한국어**（零多余语言 Cookie）；
   - 独立保留 **90 天纯英文发货存证库**（一键导出 CSV 提交 Patreon 英文客服应对恶意退单）。

---

## ⚡ 零基础作者推荐：Windows 双击图形化一键安装 & 升级（附全彩截图教程）

无需安装 Node.js 或任何编程环境（直接调用 Win10/11 系统自带组件运行）：

1. 点击本页右上角绿色 **`Code → Download ZIP`** 下载并**完整解压**到本地文件夹；
2. 先双击打开文件夹里的 **[`【先看我】图文保姆级3分钟开通教程.html`](./【先看我】图文保姆级3分钟开通教程.html)**（内置 6 张实拍步骤大图，点击可全屏放大）；
3. 双击运行 **[`OneClick-Setup.bat`](./OneClick-Setup.bat)** 弹出深色可视化助手：
   - 按窗口顶部 **① 开通免费 R2（绑 PayPal 即可） → ② 一键生成 Cloudflare 令牌 → ③ 打开 Patreon 领两把钥匙** 顺序点鼠标；
   - 点击底部绿色大按钮，**5 秒全自动建好 `GATE_KV`、`GATE_R2` 云盘桶、写入硬件级加密密钥并上线**！
4. **🔄 老用户 1 秒无损升级**：首次部署后本机通过 Windows DPAPI 加密记住升级通道；日后下载新版 ZIP 解压双击 `OneClick-Setup.bat`，无需重填任何钥匙，直接点绿色横幅里的 **「↻ 老用户一键无损升级」** 即可 3 秒完成热更新（R2 文件、档位与日志 100% 保留）！

### 备选：Cloudflare 官方网页一键部署按钮
[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/BakaMai/patreon-gate-r2)

---

## 🌐 绑定自定义域名（可选，仅需 2 步）

代码已内置动态域名自适应，无需修改任何代码或环境变量：
1. 在 Cloudflare Worker 的 **设置 (Settings) → 域和路由 (Domains & Routes)** 中点击 **添加 → 自定义域**（如 `dl.你的域名.com`）；
2. 前往 [Patreon 开发者客户端后台](https://www.patreon.com/portal/registration/register-clients) 点编辑，把 `https://dl.你的域名.com/auth/callback` 添加进 **Redirect URIs** 保存即可。

---

## 🛠️ 开发者本地模拟测试（可选）

内置零外部依赖的本地 KV + 本地磁盘 R2 分片上传/流式 Range 下载模拟器（默认端口 `8788`）：

```bash
cp .dev.vars.example .dev.vars
npm start
# 修改 src/ 后重新打包单文件 worker.js：
npm run build
```

---

## 📄 开源协议与免责声明

- 基于 [MIT License](./LICENSE) 免费开源。
- *Disclaimer: Independent open-source community tool; not affiliated with, endorsed by, or sponsored by Patreon, Inc.*
