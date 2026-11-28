import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const distDir = path.join(rootDir, "dist");
const assetsDir = path.join(rootDir, "docs", "tutorial-assets");

const rawPartnerTag = String(process.argv[2] || "").trim().replace(/[^a-zA-Z0-9_-]/g, "");
const packFolderName = rawPartnerTag ? `Patreon-Gate-R2-Beta-${rawPartnerTag}` : "Patreon-Gate-R2-Beta";
const stageDir = path.join(distDir, packFolderName);
const outZipPath = path.join(distDir, `${packFolderName}.zip`);

function findEsbuildExe() {
  const localCache = process.env.LOCALAPPDATA
    ? path.join(process.env.LOCALAPPDATA, "npm-cache", "_npx")
    : "";
  if (localCache && fs.existsSync(localCache)) {
    for (const sub of fs.readdirSync(localCache)) {
      const cand = path.join(localCache, sub, "node_modules", "@esbuild", "win32-x64", "esbuild.exe");
      if (fs.existsSync(cand)) return cand;
    }
  }
  return null;
}

function imgDataUri(fileName) {
  const full = path.join(assetsDir, fileName);
  const bytes = fs.readFileSync(full);
  const mime = fileName.toLowerCase().endsWith(".png") ? "image/png" : "image/jpeg";
  return `data:${mime};base64,${bytes.toString("base64")}`;
}

function ensureUtf8BomFile(srcPath, destPath) {
  let txt = fs.readFileSync(srcPath, "utf8");
  if (txt.charCodeAt(0) === 0xfeff) txt = txt.slice(1);
  fs.writeFileSync(destPath, "\uFEFF" + txt, "utf8");
}

// 1. Ensure source cf-deploy-gui.ps1 has UTF-8 BOM + refresh dev worker.js
ensureUtf8BomFile(
  path.join(rootDir, "scripts", "cf-deploy-gui.ps1"),
  path.join(rootDir, "scripts", "cf-deploy-gui.ps1"),
);
execFileSync(process.execPath, [path.join(rootDir, "scripts", "build-single-file.mjs")], { stdio: "inherit" });

// 2. Clean staging folder
fs.rmSync(stageDir, { recursive: true, force: true });
fs.rmSync(outZipPath, { force: true });
fs.mkdirSync(path.join(stageDir, "scripts"), { recursive: true });

// 3. Bundle & Minify/Mangle worker.js
const stagedWorkerPath = path.join(stageDir, "worker.js");
const esbuildExe = findEsbuildExe();
const buildStamp = crypto
  .createHash("sha256")
  .update(`pg-r2-beta|${rawPartnerTag || "general"}|${new Date().toISOString().slice(0, 10)}`)
  .digest("hex")
  .slice(0, 16);

if (esbuildExe) {
  execFileSync(
    esbuildExe,
    [
      path.join(rootDir, "src", "index.mjs"),
      "--bundle",
      "--format=esm",
      "--target=es2022",
      "--minify",
      "--legal-comments=none",
      `--define:__BUILD_EDITION_STAMP__='"${buildStamp}"'`,
      `--outfile=${stagedWorkerPath}`,
    ],
    { stdio: "inherit" },
  );
  const minJs = fs.readFileSync(stagedWorkerPath, "utf8");
  fs.writeFileSync(stagedWorkerPath, `const _b="${buildStamp}";void _b;${minJs}`, "utf8");
  console.log(`[OK] Minified & mangled R2 worker.js via esbuild (${fs.statSync(stagedWorkerPath).size} bytes, stamp=${buildStamp})`);
} else {
  const fallbackJs = fs.readFileSync(path.join(rootDir, "worker.js"), "utf8");
  fs.writeFileSync(stagedWorkerPath, `const _b="${buildStamp}";void _b;\n${fallbackJs}`, "utf8");
}

// 4. Copy launcher + UTF-8-BOM PowerShell GUI script
fs.copyFileSync(path.join(rootDir, "OneClick-Setup.bat"), path.join(stageDir, "OneClick-Setup.bat"));
ensureUtf8BomFile(
  path.join(rootDir, "scripts", "cf-deploy-gui.ps1"),
  path.join(stageDir, "scripts", "cf-deploy-gui.ps1"),
);

// 5. Build 100% Offline Single-File Illustrated HTML Tutorial (all 6 screenshots embedded inline!)
const img01 = imgDataUri("01-r2-free-plan.jpg");
const img02 = imgDataUri("02-r2-paypal-activate.jpg");
const img03 = imgDataUri("03-cf-token-form.png");
const img04 = imgDataUri("04-cf-token-summary.png");
const img05 = imgDataUri("05-cf-token-copy.png");
const img06 = imgDataUri("06-patreon-create-client.jpg");

const tutorialHtml = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Patreon Gate R2 — 零基础图文保姆级 3 分钟开通教程</title>
  <style>
    :root { color-scheme: dark; }
    * { box-sizing: border-box; }
    body {
      margin: 0; padding: 0 0 80px;
      font-family: "Microsoft YaHei UI", "Microsoft YaHei", "PingFang SC", system-ui, sans-serif;
      background: #0b1120; color: #f8fafc; line-height: 1.7;
    }
    .hero {
      background: linear-gradient(135deg, #0c4a6e 0%, #0f172a 60%, #064e3b 100%);
      border-bottom: 1px solid #334155; padding: 36px 24px 30px; text-align: center;
    }
    .hero-badge {
      display: inline-block; background: rgba(245, 158, 11, 0.2); color: #fcd34d;
      border: 1px solid rgba(245, 158, 11, 0.45); border-radius: 999px;
      padding: 4px 14px; font-size: 13px; font-weight: 800; margin-bottom: 12px;
    }
    .hero h1 { margin: 0 0 10px; font-size: 28px; color: #ffffff; }
    .hero p { max-width: 780px; margin: 0 auto; color: #cbd5e1; font-size: 15.5px; }
    .nav-pills {
      position: sticky; top: 0; z-index: 30; background: rgba(15, 23, 42, 0.95);
      backdrop-filter: blur(8px); border-bottom: 1px solid #1e293b;
      padding: 10px 16px; display: flex; justify-content: center; gap: 10px; flex-wrap: wrap;
    }
    .nav-pills a {
      color: #e2e8f0; text-decoration: none; font-size: 13.5px; font-weight: 700;
      background: #1e293b; border: 1px solid #334155; padding: 6px 14px; border-radius: 999px;
    }
    .nav-pills a:hover { border-color: #38bdf8; color: #38bdf8; }
    .wrap { max-width: 980px; margin: 28px auto; padding: 0 20px; }
    .step-card {
      background: #131c31; border: 1px solid #293856; border-radius: 18px;
      padding: 28px; margin-bottom: 28px; box-shadow: 0 18px 40px rgba(0, 0, 0, 0.35);
    }
    .step-head {
      display: flex; align-items: center; gap: 14px; margin-bottom: 16px;
      padding-bottom: 14px; border-bottom: 1px solid #1e293b;
    }
    .step-num {
      width: 40px; height: 40px; border-radius: 12px; background: #2563eb; color: #fff;
      font-weight: 900; font-size: 19px; display: flex; align-items: center; justify-content: center; flex-shrink: 0;
    }
    .step-num.purple { background: #0284c7; }
    .step-num.green { background: #16a34a; }
    .step-num.amber { background: #d97706; }
    .step-title { font-size: 21px; font-weight: 800; margin: 0; color: #fff; }
    .tip-box {
      background: rgba(16, 185, 129, 0.11); border: 1px solid rgba(16, 185, 129, 0.42);
      border-radius: 12px; padding: 14px 18px; margin: 14px 0; color: #d1fae5; font-size: 14.5px;
    }
    .warn-box {
      background: rgba(239, 68, 68, 0.13); border: 1px solid rgba(239, 68, 68, 0.48);
      border-radius: 12px; padding: 14px 18px; margin: 14px 0; color: #fecaca; font-size: 14.5px;
    }
    .gold-box {
      background: rgba(245, 158, 11, 0.12); border: 1px solid rgba(245, 158, 11, 0.45);
      border-radius: 12px; padding: 14px 18px; margin: 14px 0; color: #fef3c7; font-size: 14.5px;
    }
    .shot-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 18px; margin-top: 16px; }
    @media (max-width: 780px) { .shot-grid { grid-template-columns: 1fr; } }
    .shot-item {
      background: #0f172a; border: 1px solid #334155; border-radius: 14px; padding: 14px;
    }
    .shot-cap { font-size: 14px; font-weight: 700; color: #7dd3fc; margin-bottom: 10px; }
    .shot-img {
      width: 100%; border-radius: 10px; border: 1px solid #475569; cursor: zoom-in;
      display: block; transition: transform 0.15s ease; background: #fff;
    }
    .shot-img:hover { transform: scale(1.015); border-color: #38bdf8; }
    .copy-chip {
      display: inline-flex; align-items: center; gap: 6px;
      background: #0f172a; border: 1px solid #38bdf8; color: #38bdf8;
      padding: 2px 10px; border-radius: 7px; font-family: Consolas, monospace;
      font-size: 14px; font-weight: 700; cursor: pointer;
    }
    .copy-chip:hover { background: rgba(56, 189, 248, 0.16); }
    .mock-patreon {
      background: #18181b; border: 1px solid #3f3f46; border-radius: 14px; padding: 18px 20px; margin-top: 16px;
    }
    .mock-row {
      display: flex; align-items: center; justify-content: space-between; gap: 12px;
      padding: 10px 12px; border-radius: 9px; margin: 8px 0; font-size: 14px; flex-wrap: wrap;
    }
    .mock-row.good { background: rgba(34, 197, 94, 0.13); border: 1px solid rgba(34, 197, 94, 0.45); }
    .mock-row.bad { background: rgba(239, 68, 68, 0.16); border: 2px dashed #ef4444; }
    .tag { display: inline-block; padding: 2px 9px; border-radius: 6px; font-size: 12.5px; font-weight: 800; }
    .tag.ok { background: #16a34a; color: #fff; }
    .tag.no { background: #dc2626; color: #fff; }
    ul.clean { margin: 8px 0; padding-left: 20px; }
    ul.clean li { margin: 7px 0; }
    #lightbox {
      display: none; position: fixed; inset: 0; z-index: 999;
      background: rgba(2, 6, 23, 0.92); align-items: center; justify-content: center;
      padding: 24px; cursor: zoom-out;
    }
    #lightbox img {
      max-width: 95vw; max-height: 92vh; border-radius: 12px; box-shadow: 0 0 50px rgba(0,0,0,0.8); background: #fff;
    }
    #toast {
      display: none; position: fixed; bottom: 24px; right: 24px; z-index: 1000;
      background: #16a34a; color: #fff; padding: 10px 18px; border-radius: 10px; font-weight: 700;
    }
  </style>
</head>
<body>
  <div class="hero">
    <div class="hero-badge">🔒 内部受邀作者专属 Beta 整合包 · 请勿外传安装包</div>
    <h1>Patreon Gate R2 — 零代码看图照抄 3 分钟开通教程</h1>
    <p>完全不需要懂服务器或敲命令！跟着下面 6 张实拍截图点鼠标，3 分钟即可拥有「10GB 免费不限速云盘 + 15分钟绑 IP 自毁直链门禁」。<strong>（点击任意截图可全屏放大查看细节）</strong></p>
  </div>

  <div class="nav-pills">
    <a href="#prep">0. 事前准备</a>
    <a href="#step1">① 绑 PayPal 开免费 R2</a>
    <a href="#step2">② 一键生成 CF 令牌</a>
    <a href="#step3">③ 领 Patreon 两把钥匙</a>
    <a href="#step4">④ 一键自动上线</a>
    <a href="#step5">⑤ 日常传包发帖</a>
    <a href="#step6">⑥ 日后 1 秒升级</a>
  </div>

  <div class="wrap">
    <div id="prep" class="step-card">
      <div class="step-head">
        <div class="step-num amber">0</div>
        <h2 class="step-title">开始前：只需打开浏览器登录好两个网站 + 解压本文件夹</h2>
      </div>
      <ul class="clean">
        <li><strong>先把整个压缩包解压到普通文件夹</strong>，然后双击运行文件夹里的 <code>OneClick-Setup.bat</code> 弹出深色配置器窗口。</li>
        <li>在您平时用的浏览器里登录好：
          <strong>① Cloudflare 官网</strong>（<a href="https://dash.cloudflare.com" target="_blank" style="color:#38bdf8">https://dash.cloudflare.com</a>，没有账号免费注册一个即可）与
          <strong>② 您的 Patreon 创作者主账号</strong>。
        </li>
      </ul>
      <div class="tip-box">
        💡 <strong>超省心好消息（无需信用卡！）：</strong><br>
        开通 Cloudflare 免费 10GB 云盘时要求验证一下支付方式，<strong>大家完全不需要去办外币信用卡——直接绑定您平时收 Patreon 稿费的【自己的 PayPal】即可秒过！</strong><br>
        每月免费送 10GB 空间 + 全球 0 流量费（应付 <strong>$0.00 / 月</strong>），而且程序底层写死了 <strong>9.85 GB 自动防超额硬拉闸</strong>，容量快满时会直接拦截提醒删旧包，绝不会让您产生一分钱账单！
      </div>
    </div>

    <div id="step1" class="step-card">
      <div class="step-head">
        <div class="step-num">1</div>
        <h2 class="step-title">点配置器顶部按钮【① 首次必点: 开通免费 R2】（仅首次需做）</h2>
      </div>
      <p>点击配置器窗口左上角的 <strong>① 首次必点: 开通免费 R2</strong> 按钮，浏览器会直接跳到下面的页面：</p>
      <div class="shot-grid">
        <div class="shot-item">
          <div class="shot-cap">📸 截图 1-A：绑定自己的 PayPal，点蓝色按钮添加订阅</div>
          <img class="shot-img" src="${img01}" alt="开通 R2 步骤 1" onclick="openZoom(this.src)">
          <div style="font-size:13px;color:#cbd5e1;margin-top:8px">
            确认页面写着 <strong>10GB/月免费、当前应付总计 $0.00</strong>，付款方式选<strong>您自己的 PayPal</strong>，点蓝色【将 R2 订阅添加到我的帐户】。
          </div>
        </div>
        <div class="shot-item">
          <div class="shot-cap">📸 截图 1-B：勾上两个同意框，点底部【激活 R2】</div>
          <img class="shot-img" src="${img02}" alt="开通 R2 步骤 2" onclick="openZoom(this.src)">
          <div style="font-size:13px;color:#cbd5e1;margin-top:8px">
            确认今日应付 <strong>$0/月</strong>、付款方式显示您的 PayPal 图标，打勾下方两项协议，点底部蓝色大按钮【激活 R2】即大功告成！
          </div>
        </div>
      </div>
    </div>

    <div id="step2" class="step-card">
      <div class="step-head">
        <div class="step-num purple">2</div>
        <h2 class="step-title">点配置器顶部蓝色按钮【② 生成 Cloudflare 配置令牌】</h2>
      </div>
      <p>点击配置器中间的蓝色按钮 <strong>② 生成 Cloudflare 配置令牌</strong>，网址里已帮您把所需的 <strong>Workers + KV + R2</strong> 权限全部自动勾选好，<strong>您一个字都不用改，只需连点两下右下角蓝按钮即可！</strong></p>
      <div class="shot-grid">
        <div class="shot-item">
          <div class="shot-cap">📸 截图 2-A：什么都不用改，直接点右下角【继续以显示摘要】</div>
          <img class="shot-img" src="${img03}" alt="创建令牌页" onclick="openZoom(this.src)">
        </div>
        <div class="shot-item">
          <div class="shot-cap">📸 截图 2-B：摘要页直接点右下角【创建令牌】</div>
          <img class="shot-img" src="${img04}" alt="令牌摘要页" onclick="openZoom(this.src)">
        </div>
      </div>
      <div class="shot-item" style="margin-top:16px">
        <div class="shot-cap">📸 截图 2-C：点右侧复制小图标复制 cfut_ 开头的令牌 ➔ 粘贴进配置器【第 1 栏】！</div>
        <img class="shot-img" src="${img05}" alt="复制 API 令牌" onclick="openZoom(this.src)">
        <div class="gold-box" style="margin-bottom:0">
          ⚠️ <strong>注意：</strong>这串 <code>cfut_...</code> 令牌只在创建成功这一页显示一次！点右边的小方块复制按钮后，立刻粘贴到配置器窗口的 <strong>1. Cloudflare API Token</strong> 输入框里。
        </div>
      </div>
    </div>

    <div id="step3" class="step-card">
      <div class="step-head">
        <div class="step-num amber">3</div>
        <h2 class="step-title">点配置器顶部按钮【③ 打开 Patreon 领钥匙】</h2>
      </div>
      <p>点击配置器右上方的 <strong>③ 打开 Patreon 领钥匙</strong>，打开 Patreon 开发者页面，按红圈点击右上角白色按钮 <strong>【创建客户端 (Create Client)】</strong>：</p>
      <div class="shot-item">
        <div class="shot-cap">📸 截图 3-A：点击红圈处的【创建客户端】</div>
        <img class="shot-img" src="${img06}" alt="Patreon 创建客户端" onclick="openZoom(this.src)">
      </div>

      <div class="tip-box">
        📝 <strong>弹出的新建表单怎么填？（可直接点下方蓝色标签一键复制）：</strong>
        <ul class="clean" style="margin-bottom:0">
          <li><strong>App Name（应用名称）</strong>：填会员授权时看到的名字，例如点此复制 <span class="copy-chip" onclick="copyTxt('MOD Account Verification')">📋 MOD Account Verification</span></li>
          <li><strong>Description / Author / Privacy URL 等必填项</strong>：随便填 <code>1</code> 或填您的 Patreon 主页网址即可。</li>
          <li><strong>App Category（分类）</strong>：随便点选一项即可。</li>
          <li><strong>Redirect URIs（重定向回调网址 —— 先填临时占位，第 4 步再换真网址！）</strong>：先点此复制 <span class="copy-chip" onclick="copyTxt('https://example.com')">📋 https://example.com</span> 粘贴进去并回车保存！</li>
        </ul>
      </div>

      <div class="mock-patreon">
        <div style="font-weight:800;color:#fde68a;font-size:15.5px;margin-bottom:8px">
          🔍 创建好后，在列表里点右侧小箭头【 ⌄ 】展开钥匙 —— 请严格按下图位置复制前两行：
        </div>
        <div class="mock-row good">
          <div><span class="tag ok">✅ 第 1 行必拷</span> &nbsp;<strong>Client ID</strong>：<code>a_Ivqqr4G6YIJyEjO25ny_XtWd...</code></div>
          <div style="color:#86efac;font-weight:800">➔ 复制粘贴到配置器【第 4 栏】</div>
        </div>
        <div class="mock-row good">
          <div><span class="tag ok">✅ 第 2 行必拷</span> &nbsp;<strong>Client Secret</strong>：<code>••••••••••••••••••••••••••</code></div>
          <div style="color:#86efac;font-weight:800">➔ 复制粘贴到配置器【第 5 栏】</div>
        </div>
        <div class="mock-row bad">
          <div><span class="tag no">🚫 严禁触碰！</span> &nbsp;<del style="color:#fca5a5"><strong>Creator's Access Token</strong>（底下第 3、4 行）</del></div>
          <div style="color:#fca5a5;font-weight:800">❌ 千万别复制这一行！粘错会导致全员无法登录！</div>
        </div>
      </div>
    </div>

    <div id="step4" class="step-card">
      <div class="step-head">
        <div class="step-num green">4</div>
        <h2 class="step-title">一键自动上线 + 把真回调网址粘回 Patreon（最后一步！）</h2>
      </div>
      <ul class="clean">
        <li><strong>配置器【第 2 栏 门禁英文名】</strong>：起个英文短名字（如 <code>yourname-mod-dl</code>）。</li>
        <li><strong>配置器【第 3 栏 自定义二级域名】</strong>：若无已托管在 Cloudflare 的域名可直接留空，系统会自动分配免费高速的 <code>workers.dev</code> 网址。</li>
        <li><strong>配置器【第 6 栏 创作者邮箱】</strong>：填<strong>您自己登录 Patreon 的邮箱</strong>（首次登录后台自动锁死最高权限）。</li>
        <li>点击绿色大按钮 <strong>【⚡ 开始一键全自动创建存储并上线】</strong>，等待约 5 秒弹出「部署成功」！</li>
      </ul>
      <div class="warn-box">
        🚨 <strong>上线弹窗出来后，必做最后这 10 秒动作：</strong><br>
        1. 程序已经自动把您的专属回调网址（形如 <code>https://xxx.xxx.workers.dev/auth/callback</code>）复制到了剪贴板；<br>
        2. 回到刚才 <strong>截图 3-A</strong> 的 Patreon 页面，点客户端右侧的 <strong>小铅笔图标 ✏️（Edit）</strong>；<br>
        3. 把刚才占位的 <code>https://example.com</code> 删掉，<strong>粘贴成这串真回调网址并点击保存</strong>！<br>
        4. 然后就可以在弹窗点「是」直接进您的 <code>/admin</code> 管理后台啦！
      </div>
    </div>

    <div id="step5" class="step-card">
      <div class="step-head">
        <div class="step-num purple">5</div>
        <h2 class="step-title">日常发新 MOD（一劳永逸文件夹自动同步法）</h2>
      </div>
      <div class="tip-box" style="margin-bottom:0">
        📦 <strong>平时怎么传包 & 在 Patreon 发帖？</strong>
        <ul class="clean" style="margin-bottom:0">
          <li>进 <code>/admin</code> 后台 ➔ 点右上角 <strong>「🔄 同步档位」</strong> 自动拉取您的 Patreon 订阅档位。</li>
          <li>在「🗄️ Cloudflare R2 网盘」点 <strong>「＋ 新建文件夹」</strong>（例如建 <code>BASIC</code>、<code>VIP</code>），选中文件夹后直接把压缩包拖进虚线框上传（免设解压密码）。</li>
          <li>往下拉到「📦 档位与发放管理」，给对应档位下拉选择 <strong>【📁 BASIC/】</strong>，再点右上角绿色 <strong>「💾 保存设置」</strong>。<br>
            ✨ <strong>一劳永逸：</strong>绑好文件夹后，以后发新作品只要往对应文件夹里一拖，会员点老网址就能自动看到新包并带 NEW 角标！
          </li>
          <li><strong>Patreon 发帖怎么挂链接？</strong> 只需把后台展示的发放链接贴在 Patreon 帖子里即可！非会员、$0 免费关注者、退单党一律自动拒之门外；在「🛡️ 安全与黑名单」拉黑账号时，对方手里未过期的下载直链也会瞬间 403 作废。</li>
        </ul>
      </div>
    </div>

    <div id="step6" class="step-card">
      <div class="step-head">
        <div class="step-num green">6</div>
        <h2 class="step-title">日后收到新版本压缩包怎么更新？（3 秒一键无损升级！）</h2>
      </div>
      <div class="tip-box" style="margin-bottom:0">
        🔄 <strong>首次上线成功后，系统已自动在本机 Windows 加密保险箱中记住了门禁升级通道：</strong>
        <ul class="clean" style="margin-bottom:0">
          <li>以后收到新功能整合包时，只需解压新版压缩包并双击 <code>OneClick-Setup.bat</code>；</li>
          <li><strong>不需要重填任何输入框、不需要开 Patreon 找钥匙、也不需要改回调网址</strong> —— 直接点击窗口上方绿色横幅里的 <strong>【↻ 老用户一键无损升级】</strong> 按钮，3 秒即完成热更新！</li>
          <li>您网盘里传好的全部 MOD、绑好的档位与发货日志 <strong>100% 原封不动保留</strong>！</li>
        </ul>
      </div>
    </div>
  </div>

  <div id="lightbox" onclick="this.style.display='none'">
    <img id="lightboxImg" src="" alt="zoom">
  </div>
  <div id="toast">✅ 已复制到剪贴板！</div>

  <script>
    function openZoom(src) {
      document.getElementById("lightboxImg").src = src;
      document.getElementById("lightbox").style.display = "flex";
    }
    function copyTxt(txt) {
      navigator.clipboard.writeText(txt).then(() => {
        const t = document.getElementById("toast");
        t.textContent = "✅ 已复制：" + txt;
        t.style.display = "block";
        clearTimeout(window._tt);
        window._tt = setTimeout(() => { t.style.display = "none"; }, 1800);
      });
    }
  </script>
</body>
</html>`;

const tutorialFileName = "【先看我】图文保姆级3分钟开通教程.html";
fs.writeFileSync(path.join(stageDir, tutorialFileName), tutorialHtml, "utf8");
fs.writeFileSync(path.join(rootDir, tutorialFileName), tutorialHtml, "utf8");

// 6. Pack into clean UTF-8 .zip archive via 7-Zip
const sevenZip = "C:\\Program Files\\7-Zip\\7z.exe";
if (fs.existsSync(sevenZip)) {
  execFileSync(sevenZip, ["a", "-tzip", "-mx=9", "-mcu=on", outZipPath, stageDir], { stdio: "inherit" });
} else {
  execFileSync(
    "powershell.exe",
    ["-NoProfile", "-Command", `Compress-Archive -Path "${stageDir}" -DestinationPath "${outZipPath}" -Force`],
    { stdio: "inherit" },
  );
}

const zipStat = fs.statSync(outZipPath);
console.log(`\n========================================================`);
console.log(`✅ Illustrated Offline R2 Author Beta Pack Created!`);
console.log(`📦 ZIP Path : ${outZipPath}`);
console.log(`📏 ZIP Size : ${(zipStat.size / 1024).toFixed(1)} KB`);
console.log(`📂 Staged   : ${stageDir}`);
console.log(`========================================================`);
