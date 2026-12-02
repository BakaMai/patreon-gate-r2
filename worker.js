/**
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

// 前台 + 管理后台 全套 5 国语言包 (en / zh-CN / zh-TW / ja / ko)

const SUPPORTED_LANGS = [
  { code: "en", label: "English" },
  { code: "zh-CN", label: "简体中文" },
  { code: "zh-TW", label: "繁體中文" },
  { code: "ja", label: "日本語" },
  { code: "ko", label: "한국어" },
];

const FRONT_I18N = {
  en: {
    badge_verify: "PATREON OAUTH 2.0 VERIFICATION",
    setup_badge: "INITIAL SETUP GUIDE",
    setup_title: "Patreon Gate R2 — Almost Ready!",
    setup_desc: "Please finish binding KV and adding your 3 Secrets in Cloudflare Worker Settings -> Variables and Secrets:",
    setup_cb_label: "1. Copy this exact Redirect URI into your Patreon Developer Portal:",
    setup_kv_item: "Bind Workers KV Namespace named: GATE_KV",
    setup_r2_item: "Bind R2 Bucket named: GATE_R2 (10 GB Free Storage, $0 Egress)",
    label_r2_files: "Direct MOD Downloads ({count} files):",
    r2_search_ph: "🔍 Search unlocked MODs by character or name...",
    r2_no_match: "No MOD files match your search.",
    r2_new_badge: "NEW",
    btn_dl_r2: "⬇️ Download",
    btn_dl_prep: "⏳ Preparing ({sec}s)...",
    btn_dl_started: "✅ Starting...",
    dl_prep_banner: "⏳ Preparing your dedicated download — starting automatically in {sec}s...",
    dl_started_banner: "✅ Download started! Please check your browser's download bar.",
    r2_exp_hint: "⏱️ Personal download links expire in {mins} min{ipNote}. Sharing in groups will fail.",
    r2_ip_bound_note: " (locked to your current IP)",
    dl_expired_title: "Download Link Expired",
    dl_expired_desc: "For anti-piracy protection, temporary download links expire after {mins} minutes. Please click below to re-verify in 1 second and get fresh links.",
    dl_ip_title: "IP Address Mismatch",
    dl_ip_desc: "This personal download link is locked to the IP address that initiated verification and cannot be shared or opened via another proxy/device.",
    dl_missing_title: "MOD File Not Found in R2",
    dl_missing_desc: "The requested file no longer exists in the creator's R2 storage bucket.",
    dl_quota_title: "24-Hour Download Limit Reached",
    dl_quota_desc: "To guarantee high-speed bandwidth for all subscribers, each account can download up to {limit} distinct MOD archives per 24 hours (resuming already started files is unaffected). Please continue tomorrow.",
    setup_cid_item: "Add Secret: PATREON_CLIENT_ID",
    setup_csec_item: "Add Secret: PATREON_CLIENT_SECRET (Never paste Creator's Access Token!)",
    setup_owner_item: "Add Secret: CREATOR_EMAIL (Your Patreon login email)",
    setup_ok: "Configured",
    setup_missing: "Missing",
    setup_btn_admin: "Done! Sign in to Creator Admin (/admin)",
    badge_ok: "VERIFIED · UNLOCKED",
    badge_deny: "ACCESS DENIED",
    badge_error: "REQUEST ERROR",
    badge_paused: "PAUSED",
    eligible_tiers: "Eligible Membership Tiers:",
    no_tiers: "No tiers configured",
    btn_login: "Verify with Patreon",
    sec_notice:
      "Secured via official Patreon OAuth 2.0. Only your membership status is verified — we never see your password.",
    not_found_title: "Link Not Found",
    not_found_desc: "The requested reward item does not exist.",
    paused_desc: "This reward link is temporarily paused by the creator. Please check the latest Patreon post.",
    cancel_title: "Authorization Cancelled",
    cancel_desc: "You cancelled the Patreon authorization flow.",
    missing_title: "Invalid Callback Request",
    missing_desc: "Missing OAuth parameters. Please start again from the home page.",
    expired_title: "Session Expired",
    expired_desc: "Your verification session expired or cookies did not match. Please try again.",
    code_err_title: "Authorization Code Expired",
    code_err_desc: "This one-time code has already been used or expired. Please verify again.",
    api_err_title: "Patreon API Busy",
    api_err_desc: "Unable to read membership status from Patreon right now. Please try again shortly.",
    blocked_title: "Access Restricted",
    blocked_desc: "This Patreon account has been restricted from claiming rewards.",
    deny_title: "Reward Not Unlocked",
    logged_in_as: "Logged in as:",
    btn_subscribe: "Subscribe / Upgrade on Patreon",
    btn_back_home: "Back to Home",
    reason_not_member: "Your account has not joined this Patreon creator's page yet.",
    reason_free_trial: "Cloud drive links are not available during a free trial. Access unlocks automatically once billed.",
    reason_bad_charge: "Your most recent Patreon payment failed or was refunded ({status}). Please update your payment method.",
    reason_declined: "Your current subscription payment was declined. Please update your billing method on Patreon.",
    reason_inactive: "No active paid subscription was found (Free $0 followers do not include paid downloads).",
    reason_wrong_tier: "Your current tier does not include this reward (paid tier required).",
    ok_welcome: "Welcome, {name}!",
    ok_verified_tier: "Verified Membership:",
    ok_creator_preview: "Creator Owner (Preview Mode)",
    label_drive_url: "Cloud Drive Link:",
    label_extract_code: "Access / Passcode:",
    default_perk_title: "🎁 Exclusive Tier Perks",
    btn_copy_short: "Copy",
    copied_short: "Copied!",
    btn_open_drive: "Open Cloud Drive",
    btn_admin_entry: "Creator Admin",
    bound_footer_1: "Verified Account: {name} (Patreon UID: {uid})",
    bound_footer_2: "For personal subscriber use only. Do not redistribute or share links publicly.",
  },
  "zh-CN": {
    badge_verify: "PATREON OAUTH 2.0 资格核验",
    setup_badge: "首次部署向导",
    setup_title: "Patreon Gate R2 — 还差最后一步即可启用！",
    setup_desc: "请前往您的 Cloudflare Worker 后台（Settings -> Bindings 与 Variables and Secrets）完成以下配置：",
    setup_cb_label: "1. 请复制下方回调网址，粘贴到 Patreon 开发者后台的 Redirect URIs：",
    setup_kv_item: "绑定 Workers KV 命名空间（变量名必须填 GATE_KV）",
    setup_r2_item: "绑定 R2 存储桶（变量名必须填 GATE_R2，享 10GB 免费空间 + 0 流量费）",
    label_r2_files: "专属高速直链库（本档共 {count} 个文件）：",
    r2_search_ph: "🔍 输入角色名或关键词快速搜索已解锁的 MOD...",
    r2_no_match: "没有找到匹配的 MOD 文件。",
    r2_new_badge: "最新",
    btn_dl_r2: "⬇️ 立即下载",
    btn_dl_prep: "⏳ 准备中 ({sec}s)...",
    btn_dl_started: "✅ 已开始下载",
    dl_prep_banner: "⏳ 您的专属高速下载正在准备中，将在 {sec} 秒后自动开始下载...",
    dl_started_banner: "✅ 下载已启动！请留意浏览器右上角下载栏。",
    r2_exp_hint: "⏱️ 专属动态直链将在 {mins} 分钟后自动作废{ipNote}，转发群聊无效。",
    r2_ip_bound_note: "（已绑定您当前的网络 IP）",
    dl_expired_title: "临时下载直链已过期",
    dl_expired_desc: "为防止网盘链接被盗转，每次生成的专属直链仅在 {mins} 分钟内有效。请返回首页重新点击验证即可秒领新直链。",
    dl_ip_title: "下载链接 IP 不匹配（防转发拦截）",
    dl_ip_desc: "该专属下载直链已绑定验证时的本人网络 IP，无法转发给他人或跨代理节点打开。若您刚切换了网络/梯子，请返回首页重新验证领取。",
    dl_missing_title: "R2 存储桶中未找到该文件",
    dl_missing_desc: "创作者可能已更新或移除该版本的 MOD 压缩包，请返回首页重新获取或查看最新动态。",
    dl_quota_title: "今日下载作品数量已达上限",
    dl_quota_desc: "为保障全体会员的高速下载体验，单账号每 24 小时最多可下载 {limit} 个不同作品压缩包（同一作品断点续传或重下不受影响），请明日再继续下载。",
    setup_cid_item: "添加加密变量 PATREON_CLIENT_ID（填 Patreon 第1行 Client ID）",
    setup_csec_item: "添加加密变量 PATREON_CLIENT_SECRET（填第2行 Secret，切勿填下方 Access Token！）",
    setup_owner_item: "添加加密变量 CREATOR_EMAIL（填您登录 Patreon 的邮箱）",
    setup_ok: "已配置",
    setup_missing: "未配置",
    setup_btn_admin: "全部配好后：点击登录创作者后台 (/admin)",
    badge_ok: "验证通过 · 已解锁",
    badge_deny: "验证未通过",
    badge_error: "请求异常",
    badge_paused: "暂停领取",
    eligible_tiers: "可领取的订阅档位：",
    no_tiers: "暂未配置档位",
    btn_login: "使用 Patreon 账号验证",
    sec_notice:
      "安全说明：本页面通过 Patreon 官方 OAuth 2.0 授权核验订阅档位，绝不会触碰您的账号密码。",
    not_found_title: "链接无效",
    not_found_desc: "未找到请求的作品资源配置。",
    paused_desc: "创作者当前已暂停该资源的领取，请稍后再试或查看最新动态。",
    cancel_title: "未完成授权",
    cancel_desc: "您取消了 Patreon 授权流程。",
    missing_title: "无效的回调请求",
    missing_desc: "缺少授权参数，请从首页重新点击按钮发起验证。",
    expired_title: "验证会话已过期",
    expired_desc: "浏览器验证 Cookie 不匹配或已超过 10 分钟有效期，请重新发起登录。",
    code_err_title: "单次授权码已失效",
    code_err_desc: "该授权码已被使用或过期，请返回首页重新点击验证。",
    api_err_title: "Patreon 接口繁忙",
    api_err_desc: "暂时无法读取 Patreon 会员状态，请稍后重试。",
    blocked_title: "访问受限",
    blocked_desc: "该 Patreon 账号已被限制领取此内容。",
    deny_title: "暂未解锁网盘地址",
    logged_in_as: "当前登录账号：",
    btn_subscribe: "前往 Patreon 订阅 / 升级档位",
    btn_back_home: "返回首页",
    reason_not_member: "您的账号尚未加入本 Patreon 创作者频道。",
    reason_free_trial: "免费试用期内暂不开放网盘直链领取，转为正式付费订阅后即可自动解锁。",
    reason_bad_charge: "您最近的账单扣款状态异常（{status}），请前往 Patreon 检查支付方式。",
    reason_declined: "您当期订阅扣款未成功（Declined），请在 Patreon 更新付款方式后重试。",
    reason_inactive: "未检测到有效付费订阅（Free $0 免费关注会员不包含此付费资源）。",
    reason_wrong_tier: "您当前的订阅档位不包含此资源，升级至对应付费档位后即可立即领取。",
    ok_welcome: "欢迎您，{name}！",
    ok_verified_tier: "已核验档位：",
    ok_creator_preview: "创作者本人账号（直通预览）",
    label_drive_url: "网盘地址：",
    label_extract_code: "提取码 / 密码：",
    default_perk_title: "🎁 档位专属附加福利",
    btn_copy_short: "复制",
    copied_short: "已复制!",
    btn_open_drive: "立即打开网盘",
    btn_admin_entry: "进入管理后台",
    bound_footer_1: "核验绑定账号：{name} (Patreon UID: {uid})",
    bound_footer_2: "仅供订阅本人使用，严禁公开转发或分享下载链接。",
  },
  "zh-TW": {
    badge_verify: "PATREON OAUTH 2.0 資格核驗",
    setup_badge: "首次部署精靈",
    setup_title: "Patreon Gate R2 — 還差最後一步即可啟用！",
    setup_desc: "請前往您的 Cloudflare Worker 後台（Settings -> Bindings 與 Variables and Secrets）完成以下設定：",
    setup_cb_label: "1. 請複製下方回呼網址，貼上至 Patreon 開發者後台的 Redirect URIs：",
    setup_kv_item: "綁定 Workers KV 命名空間（變數名稱必須填 GATE_KV）",
    setup_r2_item: "綁定 R2 儲存桶（變數名稱必須填 GATE_R2，享 10GB 免費空間 + 0 流量費）",
    label_r2_files: "專屬高速直連庫（本方案共 {count} 個檔案）：",
    r2_search_ph: "🔍 輸入角色名稱或關鍵字搜尋已解鎖的 MOD...",
    r2_no_match: "找不到相符的 MOD 檔案。",
    r2_new_badge: "最新",
    btn_dl_r2: "⬇️ 立即下載",
    btn_dl_prep: "⏳ 準備中 ({sec}s)...",
    btn_dl_started: "✅ 已開始下載",
    dl_prep_banner: "⏳ 您的專屬高速下載正在準備中，將在 {sec} 秒後自動開始下載...",
    dl_started_banner: "✅ 下載已啟動！請留意瀏覽器下載列。",
    r2_exp_hint: "⏱️ 專屬動態直連將在 {mins} 分鐘後自動作廢{ipNote}，轉發無效。",
    r2_ip_bound_note: "（已綁定您目前的網路 IP）",
    dl_expired_title: "臨時下載連結已過期",
    dl_expired_desc: "為防止連結遭盜轉，每次產生的專屬直連僅在 {mins} 分鐘內有效。請返回首頁重新驗證即可秒領新連結。",
    dl_ip_title: "下載連結 IP 不符（防轉發攔截）",
    dl_ip_desc: "此專屬下載直連已綁定驗證時的本人網路 IP，無法轉發他人或跨節點開啟。若您剛切換網路，請返回首頁重新驗證。",
    dl_missing_title: "R2 儲存桶中找不到此檔案",
    dl_missing_desc: "創作者可能已更新或移除此版本的 MOD 檔案，請返回首頁重新取得。",
    dl_quota_title: "今日下載作品數量已達上限",
    dl_quota_desc: "為保障全體會員的高速下載頻寬，單一帳號每 24 小時最多可下載 {limit} 個不同作品壓縮檔（同一檔案續傳或重下不受影響），請明日再繼續下載。",
    setup_cid_item: "新增加密變數 PATREON_CLIENT_ID（填 Patreon 第1行 Client ID）",
    setup_csec_item: "新增加密變數 PATREON_CLIENT_SECRET（填第2行 Secret，切勿填下方 Access Token！）",
    setup_owner_item: "新增加密變數 CREATOR_EMAIL（填您登入 Patreon 的信箱）",
    setup_ok: "已設定",
    setup_missing: "未設定",
    setup_btn_admin: "設定完成後：點擊登入創作者後台 (/admin)",
    badge_ok: "驗證通過 · 已解鎖",
    badge_deny: "驗證未通過",
    badge_error: "請求異常",
    badge_paused: "暫停領取",
    eligible_tiers: "可領取的訂閱方案：",
    no_tiers: "暫未設定方案",
    btn_login: "使用 Patreon 帳號驗證",
    sec_notice:
      "安全說明：本頁面透過 Patreon 官方 OAuth 2.0 授權核驗訂閱狀態，絕不會接觸您的帳號密碼。",
    not_found_title: "連結無效",
    not_found_desc: "找不到請求的作品資源設定。",
    paused_desc: "創作者目前已暫停此資源的領取，請稍後再試或查看最新貼文。",
    cancel_title: "未完成授權",
    cancel_desc: "您取消了 Patreon 授權流程。",
    missing_title: "無效的回呼請求",
    missing_desc: "缺少授權參數，請從首頁重新點擊按鈕發起驗證。",
    expired_title: "驗證工作階段已過期",
    expired_desc: "瀏覽器驗證 Cookie 不符或已超過 10 分鐘有效期，請重新登入。",
    code_err_title: "單次授權碼已失效",
    code_err_desc: "此授權碼已被使用或過期，請返回首頁重新驗證。",
    api_err_title: "Patreon 介面繁忙",
    api_err_desc: "暫時無法讀取 Patreon 會員狀態，請稍後再試。",
    blocked_title: "存取受限",
    blocked_desc: "此 Patreon 帳號已被限制領取內容。",
    deny_title: "尚未解鎖雲端硬碟連結",
    logged_in_as: "目前登入帳號：",
    btn_subscribe: "前往 Patreon 訂閱 / 升級方案",
    btn_back_home: "返回首頁",
    reason_not_member: "您的帳號尚未加入本 Patreon 創作者頻道。",
    reason_free_trial: "免費試用期間暫不開放雲端連結領取，轉為正式付費訂閱後將自動解鎖。",
    reason_bad_charge: "您最近的帳單扣款狀態異常（{status}），請前往 Patreon 檢查付款方式。",
    reason_declined: "您當期訂閱扣款失敗（Declined），請於 Patreon 更新付款方式後重試。",
    reason_inactive: "未偵測到有效付費訂閱（Free $0 免費追蹤會員不包含此付費資源）。",
    reason_wrong_tier: "您目前的訂閱方案不包含此資源，升級至對應付費方案後即可立即領取。",
    ok_welcome: "歡迎您，{name}！",
    ok_verified_tier: "已核驗方案：",
    ok_creator_preview: "創作者本人帳號（直通預覽）",
    label_drive_url: "雲端硬碟連結：",
    label_extract_code: "提取碼 / 密碼：",
    default_perk_title: "🎁 方案專屬附加福利",
    btn_copy_short: "複製",
    copied_short: "已複製!",
    btn_open_drive: "立即開啟雲端硬碟",
    btn_admin_entry: "進入管理後台",
    bound_footer_1: "核驗綁定帳號：{name} (Patreon UID: {uid})",
    bound_footer_2: "僅供訂閱本人使用，請勿公開轉發或分享下載連結。",
  },
  ja: {
    badge_verify: "PATREON OAUTH 2.0 支援者認証",
    setup_badge: "初期セットアップ案内",
    setup_title: "Patreon Gate R2 — あと少しで準備完了です！",
    setup_desc: "Cloudflare Worker 管理画面（Settings -> Bindings / Variables and Secrets）で以下の設定を完了してください：",
    setup_cb_label: "1. 以下の Redirect URI をコピーし、Patreon 開発者ポータルに登録してください：",
    setup_kv_item: "Workers KV 名前空間をバインド（変数名: GATE_KV）",
    setup_r2_item: "R2 バケットをバインド（変数名: GATE_R2 / 10GB無料・通信料$0）",
    label_r2_files: "専用ダイレクトダウンロード（{count} 件）：",
    r2_search_ph: "🔍 キャラ名・キーワードで MOD を検索...",
    r2_no_match: "一致する MOD ファイルが見つかりません。",
    r2_new_badge: "NEW",
    btn_dl_r2: "⬇️ ダウンロード",
    btn_dl_prep: "⏳ 準備中 ({sec}秒)...",
    btn_dl_started: "✅ 開始しました",
    dl_prep_banner: "⏳ 専用ダウンロードを準備しています。あと {sec} 秒で自動的に開始されます...",
    dl_started_banner: "✅ ダウンロードを開始しました！ブラウザのダウンロード欄をご確認ください。",
    r2_exp_hint: "⏱️ この専用リンクは {mins} 分後に自動失効します{ipNote}（共有・転載無効）。",
    r2_ip_bound_note: "（現在の IP アドレスに固定）",
    dl_expired_title: "ダウンロードリンクの有効期限切れ",
    dl_expired_desc: "無断転載防止のため、専用リンクは {mins} 分で失効します。トップページから再度認証して新しいリンクを取得してください。",
    dl_ip_title: "IP アドレス不一致（共有ブロック）",
    dl_ip_desc: "この専用リンクは認証時の IP アドレスに紐付けられているため、第三者への共有や別回線からのアクセスはできません。",
    dl_missing_title: "R2 内にファイルが見つかりません",
    dl_missing_desc: "クリエイターによりファイルが更新または削除された可能性があります。",
    dl_quota_title: "24時間のダウンロード上限に達しました",
    dl_quota_desc: "全支援者の高速通信を維持するため、1アカウントあたり24時間につき最大 {limit} 作品までのダウンロード制限を設けています（途中再開・再DLは対象外）。明日またご利用ください。",
    setup_cid_item: "Secret 追加: PATREON_CLIENT_ID",
    setup_csec_item: "Secret 追加: PATREON_CLIENT_SECRET（Creator's Access Token は絶対に入力しないでください）",
    setup_owner_item: "Secret 追加: CREATOR_EMAIL（ご自身の Patreon ログインメール）",
    setup_ok: "設定済",
    setup_missing: "未設定",
    setup_btn_admin: "設定完了後：クリエイター管理画面へログイン (/admin)",
    badge_ok: "認証完了 · ロック解除",
    badge_deny: "認証エラー",
    badge_error: "リクエストエラー",
    badge_paused: "配布一時停止中",
    eligible_tiers: "対象の支援プラン（Tier）：",
    no_tiers: "対象プラン未設定",
    btn_login: "Patreon アカウントで認証する",
    sec_notice:
      "Patreon 公式 OAuth 2.0 を使用して支援状況のみを確認します。パスワード等の機密情報は一切取得しません。",
    not_found_title: "無効なリンク",
    not_found_desc: "指定された特典アイテムが見つかりません。",
    paused_desc: "現在クリエイターによりこの特典の配布が一時停止されています。最新の投稿をご確認ください。",
    cancel_title: "認証がキャンセルされました",
    cancel_desc: "Patreon の認証がキャンセルされました。",
    missing_title: "無効なコールバック",
    missing_desc: "認証パラメータが不足しています。トップページからやり直してください。",
    expired_title: "セッションの有効期限切れ",
    expired_desc: "認証セッションの有効期限（10分）が切れたか、Cookie が一致しません。再度お試しください。",
    code_err_title: "認証コードの期限切れ",
    code_err_desc: "ワンタイム認証コードは既に使用済みか期限切れです。トップページから再度認証してください。",
    api_err_title: "Patreon API 通信エラー",
    api_err_desc: "現在 Patreon から支援状況を取得できません。しばらくしてから再度お試しください。",
    blocked_title: "アクセス制限",
    blocked_desc: "この Patreon アカウントは特典の受け取りが制限されています。",
    deny_title: "ダウンロードリンク未解放",
    logged_in_as: "ログイン中のアカウント：",
    btn_subscribe: "Patreon で支援・プラン変更する",
    btn_back_home: "トップへ戻る",
    reason_not_member: "この Patreon クリエイターページにまだ参加していません。",
    reason_free_trial: "無料トライアル期間中はダウンロードリンクを取得できません。本決済完了後に解放されます。",
    reason_bad_charge: "直近のお支払いステータスに問題があります（{status}）。Patreon でお支払い方法をご確認ください。",
    reason_declined: "今月のお支払いが承認されませんでした（Declined）。お支払い方法を更新してください。",
    reason_inactive: "有効な有料支援が確認できませんでした（無料フォロワーは対象外です）。",
    reason_wrong_tier: "現在の支援プランはこの特典の対象外です。上位プランへの変更をご検討ください。",
    ok_welcome: "ようこそ、{name} さん！",
    ok_verified_tier: "確認済みプラン：",
    ok_creator_preview: "クリエイター本人（プレビューモード）",
    label_drive_url: "配布ドライブ URL：",
    label_extract_code: "パスコード / 合言葉：",
    default_perk_title: "🎁 プラン限定追加特典",
    btn_copy_short: "コピー",
    copied_short: "コピー済!",
    btn_open_drive: "クラウドドライブを開く",
    btn_admin_entry: "管理画面へ",
    bound_footer_1: "認証アカウント：{name} (Patreon UID: {uid})",
    bound_footer_2: "ご本人のみご利用いただけます。リンクの無断転載・共有は固くお断りいたします。",
  },
  ko: {
    badge_verify: "PATREON OAUTH 2.0 후원자 인증",
    setup_badge: "초기 설정 안내",
    setup_title: "Patreon Gate R2 — 거의 준비되었습니다!",
    setup_desc: "Cloudflare Worker 설정(Settings -> Bindings 및 Variables and Secrets)에서 아래 항목을 완료해 주세요:",
    setup_cb_label: "1. 아래 Redirect URI를 복사하여 Patreon 개발자 포털에 등록하세요:",
    setup_kv_item: "Workers KV 네임스페이스 바인딩 (변수명: GATE_KV)",
    setup_r2_item: "R2 버킷 바인딩 (변수명: GATE_R2 / 10GB 무료 · 트래픽 요금 $0)",
    label_r2_files: "전용 고속 직접 다운로드 ({count}개 파일):",
    r2_search_ph: "🔍 캐릭터명 또는 키워드로 MOD 빠른 검색...",
    r2_no_match: "검색어와 일치하는 MOD 파일이 없습니다.",
    r2_new_badge: "NEW",
    btn_dl_r2: "⬇️ 다운로드",
    btn_dl_prep: "⏳ 준비 중 ({sec}초)...",
    btn_dl_started: "✅ 다운로드 시작됨",
    dl_prep_banner: "⏳ 전용 다운로드를 준비 중입니다. {sec}초 후 자동으로 시작됩니다...",
    dl_started_banner: "✅ 다운로드가 시작되었습니다! 브라우저 다운로드 목록을 확인해 주세요.",
    r2_exp_hint: "⏱️ 이 전용 링크는 {mins}분 후 자동 만료됩니다{ipNote} (공유 작동 불가).",
    r2_ip_bound_note: " (현재 접속 IP에 고정됨)",
    dl_expired_title: "다운로드 링크 만료됨",
    dl_expired_desc: "무단 공유 방지를 위해 전용 링크는 {mins}분 동안만 유효합니다. 홈으로 돌아가 다시 인증하면 새 링크가 즉시 발급됩니다.",
    dl_ip_title: "접속 IP 불일치 (공유 차단됨)",
    dl_ip_desc: "이 전용 다운로드 링크는 인증 당시의 본인 IP에 고정되어 있어 타인에게 공유하거나 다른 네트워크에서 열 수 없습니다.",
    dl_missing_title: "R2 버킷에서 파일을 찾을 수 없음",
    dl_missing_desc: "크리에이터가 해당 MOD 파일을 업데이트했거나 삭제했을 수 있습니다.",
    dl_quota_title: "일일 다운로드 한도 도달",
    dl_quota_desc: "모든 후원자의 쾌적한 다운로드 속도를 위해 계정당 24시간 내 최대 {limit}개의 서로 다른 MOD만 다운로드할 수 있습니다(이어받기 및 재다운로드는 제외). 내일 다시 이용해 주세요.",
    setup_cid_item: "Secret 추가: PATREON_CLIENT_ID",
    setup_csec_item: "Secret 추가: PATREON_CLIENT_SECRET (주의: Creator's Access Token은 절대 입력하지 마세요!)",
    setup_owner_item: "Secret 추가: CREATOR_EMAIL (본인의 Patreon 로그인 이메일)",
    setup_ok: "설정됨",
    setup_missing: "미설정",
    setup_btn_admin: "설정 완료 후: 크리에이터 관리자 로그인 (/admin)",
    badge_ok: "인증 완료 · 잠금 해제됨",
    badge_deny: "인증 실패",
    badge_error: "요청 오류",
    badge_paused: "배포 일시 중지",
    eligible_tiers: "수령 가능한 후원 등급(Tier):",
    no_tiers: "설정된 등급 없음",
    btn_login: "Patreon 계정으로 인증하기",
    sec_notice:
      "Patreon 공식 OAuth 2.0을 통해 후원 상태만 확인하며, 계정 비밀번호에는 절대 접근하지 않습니다.",
    not_found_title: "유효하지 않은 링크",
    not_found_desc: "요청하신 리워드 항목을 찾을 수 없습니다.",
    paused_desc: "크리에이터가 현재 이 리워드 배포를 일시 중지했습니다. 최신 게시글을 확인해 주세요.",
    cancel_title: "인증 취소됨",
    cancel_desc: "Patreon 권한 승인이 취소되었습니다.",
    missing_title: "잘못된 콜백 요청",
    missing_desc: "인증 매개변수가 누락되었습니다. 첫 화면에서 다시 시도해 주세요.",
    expired_title: "인증 세션 만료",
    expired_desc: "인증 세션(10분)이 만료되었거나 쿠키가 일치하지 않습니다. 다시 시도해 주세요.",
    code_err_title: "일회용 인증 코드 만료",
    code_err_desc: "이미 사용되었거나 만료된 코드입니다. 처음부터 다시 인증해 주세요.",
    api_err_title: "Patreon API 응답 지연",
    api_err_desc: "현재 Patreon 후원 정보를 불러올 수 없습니다. 잠시 후 다시 시도해 주세요.",
    blocked_title: "접근 제한됨",
    blocked_desc: "해당 Patreon 계정은 리워드 수령이 제한되었습니다.",
    deny_title: "클라우드 링크 잠금 미해제",
    logged_in_as: "현재 로그인 계정:",
    btn_subscribe: "Patreon에서 후원 / 등급 업그레이드",
    btn_back_home: "홈으로 돌아가기",
    reason_not_member: "아직 이 Patreon 크리에이터 채널에 가입하지 않았습니다.",
    reason_free_trial: "무료 체험 기간 중에는 클라우드 링크가 제공되지 않으며, 정식 결제 후 자동 해제됩니다.",
    reason_bad_charge: "최근 결제 상태에 문제가 있습니다({status}). Patreon 결제 수단을 확인해 주세요.",
    reason_declined: "이번 달 정기 결제가 실패했습니다(Declined). 결제 수단을 업데이트한 후 다시 시도해 주세요.",
    reason_inactive: "유효한 유료 후원 내역이 없습니다(무료 팔로워 $0 등급은 제외됩니다).",
    reason_wrong_tier: "현재 후원 중인 등급에는 이 리워드가 포함되지 않습니다.",
    ok_welcome: "환영합니다, {name}님!",
    ok_verified_tier: "확인된 후원 등급:",
    ok_creator_preview: "크리에이터 본인 (미리보기 모드)",
    label_drive_url: "클라우드 드라이브 링크:",
    label_extract_code: "추출 코드 / 비밀번호:",
    default_perk_title: "🎁 등급 전용 추가 혜택",
    btn_copy_short: "복사",
    copied_short: "복사됨!",
    btn_open_drive: "클라우드 드라이브 열기",
    btn_admin_entry: "관리자 페이지",
    bound_footer_1: "인증된 계정: {name} (Patreon UID: {uid})",
    bound_footer_2: "후원자 본인 전용 링크입니다. 무단 공유 및 재배포를 금지합니다.",
  },
};

const ADMIN_I18N = {
  en: {
    login_badge: "ADMIN",
    login_title: "Creator Console",
    login_desc: "Sign in with your Patreon creator account.",
    login_btn: "Sign in with Patreon",
    back_front: "Back to Portal",
    not_owner_title: "Access Denied",
    not_owner_desc: "Restricted to the Patreon campaign owner.",
    nav_title: "Admin Console",
    creator_pill: "Creator",
    btn_save_all: "💾 Save",
    btn_sync_tiers: "🔄 Sync Tiers",
    btn_preview_front: "👀 Preview",
    btn_logout: "Log Out",
    sec_r2_title: "🗄️ Cloudflare R2 Storage",
    sec_r2_sub: "",
    r2_used_label: "Used",
    r2_free_label: "Available (10 GB)",
    r2_overage_fee_label: "Est. Overage ($0.015/GB-mo)",
    r2_count_label: "Total Files",
    r2_est_label: "Est. Remaining (~80MB)",
    r2_overage_unl_label: "Pay-as-you-go ($0.15 / +10GB)",
    lbl_allow_r2_overage: "Allow >10 GB Paid Overage ($0.015/GB-mo)",
    r2_tab_all: "🗂️ All",
    r2_tab_root: "📂 Root",
    r2_btn_new_folder: "＋ New Folder",
    r2_btn_del_folder: "🗑️ Delete [{folder}]",
    r2_prompt_folder: "New folder name (e.g. BASIC, VIP):",
    r2_confirm_del_folder_empty: "Remove empty folder [{folder}]?",
    r2_confirm_del_folder_files: "⚠️ Folder [{folder}] contains {count} file(s). Permanently delete folder and all files inside?",
    r2_upload_target: "📂 Target: {target}",
    r2_target_root: "Root",
    r2_drop_title: "📤 Drop .zip / .7z / .rar files here to upload, or click to select",
    r2_drop_sub: "Supports batch upload & automatic chunking",
    r2_btn_refresh: "🔄 Refresh",
    r2_btn_cancel_up: "Cancel",
    r2_uploading: "Uploading {name} ({pct}% · {done} / {total})...",
    r2_upload_done: "✅ Uploaded {name}",
    r2_filter_ph: "🔍 Search files...",
    r2_col_name: "Filename",
    r2_col_folder: "Folder",
    r2_col_size: "Size",
    r2_col_date: "Uploaded (UTC)",
    r2_col_bound: "Bound Tiers",
    r2_col_act: "Actions",
    r2_unbound: "Unbound",
    r2_move_ph: "Move to...",
    r2_move_root: "📂 Root",
    r2_moved_toast: "✅ Moved to {dest}",
    r2_btn_test_dl: "Test DL",
    r2_btn_del: "Delete",
    r2_no_files: "No files in this folder.",
    r2_confirm_del: "Permanently delete [{key}]?{boundWarn}",
    r2_bound_warn: "\n\n⚠️ Currently bound to: {where}",
    lbl_r2_tier_files: "🗄️ Bound R2 Folders / Files:",
    r2_select_placeholder: "＋ Select folder or file...",
    r2_opt_group_folders: "📁 Folders (Auto-sync)",
    r2_opt_group_files: "📦 Individual Files",
    r2_chip_folder_prefix: "📁 ",
    r2_folder_count_suffix: " ({count})",
    lbl_drive_url_r2: "External Mirror URL (Optional)",
    lbl_dl_ttl: "Download Link Expiry (Minutes)",
    lbl_bind_ip: "Lock download links to client IP",
    sec_items_title: "📦 Tiers & Rewards",
    sec_items_sub: "",
    btn_add_item: "＋ New Link",
    post_link_label: "Post URL:",
    direct_link_label: "Direct URL:",
    btn_copy_page: "Copy URL",
    btn_copy_direct: "Copy Direct",
    btn_del_item: "Delete",
    lbl_page_title: "Page Title",
    lbl_page_sub: "Subtitle (Optional)",
    lbl_item_enabled: "Enabled",
    lbl_allow_tier: "Allow Tier:",
    lbl_drive_url: "Cloud URL (Optional)",
    lbl_extract_code: "Passcode (Optional)",
    lbl_tier_note: "Note / Archive Password (Optional)",
    perks_toggle_title: "🎁 Extra Perks & Mirror Links",
    perks_configured_badge: "Active",
    btn_add_extra_link: "＋ Add Link",
    ph_extra_label: "Label (e.g. Discord / Mirror)",
    ph_extra_code: "Code (Optional)",
    lbl_custom_title: "Section Title (Optional)",
    ph_custom_title: "e.g. 🎁 VIP Perks",
    lbl_custom_content: "Perks Content (URLs auto-link)",
    ph_custom_content: "Enter Discord invite, notes, or bonus codes...",
    sec_gate_title: "🛡️ Security & Blocklist",
    sec_gate_sub: "",
    lbl_daily_limit: "24h Download Cap per User (0 = Unlimited)",
    lbl_blocked_uids: "🚫 Blocklist (Drag across rows to multi-select)",
    ban_picker_ph: "＋ Select recent subscriber to block...",
    ban_manual_ph: "Enter UID or email...",
    ban_btn_add: "＋ Block",
    ban_sel_all: "Select All",
    ban_btn_batch_unban: "🔓 Unblock Selected ({count})",
    ban_empty_hint: "No blocked accounts.",
    ban_unknown_user: "Manual UID",
    ban_no_email: "No email",
    lbl_allow_trial: "Allow Free Trial users",
    sec_logs_title: "📋 Activity & Logs",
    sec_logs_sub: "",
    tab_recent100: "📡 Recent Activity",
    tab_proof90d: "🏛️ 90-Day Proofs",
    stat_recent100: "Recent Events",
    stat_total: "90-Day Proofs",
    stat_burst: "Rapid-Login Alerts",
    stat_multi_ip: "Multi-IP Alerts",
    status_ok: "✅ Granted",
    status_deny: "⛔ Blocked",
    search_placeholder: "Search UID / Email / Name / Item...",
    btn_export_csv: "📥 Export CSV",
    btn_clear_logs: "Clear",
    col_time_feed: "Time (UTC)",
    col_status: "Status",
    col_detail: "Detail",
    col_ip_single: "IP",
    col_time: "Last / First UTC",
    col_item: "Item",
    col_user: "User (UID & Email)",
    col_burst: "Access Stats",
    col_tier: "Tier & Resource",
    col_ips: "IP History",
    col_actions: "Actions",
    btn_copy_proof: "Copy Proof",
    btn_ban: "Block",
    btn_unban: "Unblock",
    no_recent_logs: "No recent activity.",
    no_logs: "No delivery records yet.",
    toast_saved: "✅ Saved",
    toast_copied: "✅ Copied",
    prompt_slug: "Short link ID (e.g. mod-v2):",
    confirm_del_item: "Delete link [{key}]?",
    confirm_clear_recent: "Clear Recent Activity? (90-day proofs are kept)",
    confirm_clear_logs: "Clear all 90-Day Proofs?",
  },
  "zh-CN": {
    login_badge: "ADMIN",
    login_title: "创作者管理后台",
    login_desc: "请使用 Patreon 创作者本人账号登录。",
    login_btn: "使用 Patreon 登录",
    back_front: "返回领链页",
    not_owner_title: "无访问权限",
    not_owner_desc: "仅限本频道创作者本人访问。",
    nav_title: "管理后台",
    creator_pill: "创作者",
    btn_save_all: "💾 保存设置",
    btn_sync_tiers: "🔄 同步档位",
    btn_preview_front: "👀 预览前台",
    btn_logout: "退出",
    sec_r2_title: "🗄️ Cloudflare R2 网盘",
    sec_r2_sub: "",
    r2_used_label: "已用空间",
    r2_free_label: "剩余免费空间 (共 10 GB)",
    r2_overage_fee_label: "超额预估月费 ($0.015/GB)",
    r2_count_label: "文件总数",
    r2_est_label: "预计还可存 (按80MB)",
    r2_overage_unl_label: "弹性扩容已开启 ($0.15/10GB)",
    lbl_allow_r2_overage: "允许超 10GB 付费扩容 ($0.015/GB·月)",
    r2_tab_all: "🗂️ 全部文件",
    r2_tab_root: "📂 根目录",
    r2_btn_new_folder: "＋ 新建文件夹",
    r2_btn_del_folder: "🗑️ 删除文件夹 [{folder}]",
    r2_prompt_folder: "输入新文件夹名称（如 BASIC、VIP）：",
    r2_confirm_del_folder_empty: "确定移除空文件夹 [{folder}] 吗？",
    r2_confirm_del_folder_files: "⚠️ 文件夹 [{folder}] 内含 {count} 个文件，确定连同文件永久删除吗？",
    r2_upload_target: "📂 上传位置：{target}",
    r2_target_root: "根目录",
    r2_drop_title: "📤 拖拽 .zip / .7z / .rar 压缩包到此上传，或点击选择文件",
    r2_drop_sub: "支持多文件批量上传 · 大文件自动分片续传",
    r2_btn_refresh: "🔄 刷新列表",
    r2_btn_cancel_up: "取消上传",
    r2_uploading: "正在上传 {name}（{pct}% · {done} / {total}）...",
    r2_upload_done: "✅ {name} 上传完成",
    r2_filter_ph: "🔍 搜索文件名...",
    r2_col_name: "文件名",
    r2_col_folder: "文件夹",
    r2_col_size: "大小",
    r2_col_date: "上传时间 (UTC)",
    r2_col_bound: "绑定档位",
    r2_col_act: "操作",
    r2_unbound: "未绑定",
    r2_move_ph: "📂 移至...",
    r2_move_root: "📂 根目录",
    r2_moved_toast: "✅ 已移至 {dest}",
    r2_btn_test_dl: "测试下载",
    r2_btn_del: "删除",
    r2_no_files: "当前目录暂无文件。",
    r2_confirm_del: "确定永久删除 [{key}] 吗？{boundWarn}",
    r2_bound_warn: "\n\n⚠️ 当前已绑定至：{where}",
    lbl_r2_tier_files: "🗄️ 绑定 R2 文件夹或文件：",
    r2_select_placeholder: "＋ 选择文件夹或文件...",
    r2_opt_group_folders: "📁 文件夹（新上传自动同步）",
    r2_opt_group_files: "📦 单个文件",
    r2_chip_folder_prefix: "📁 ",
    r2_folder_count_suffix: " ({count})",
    lbl_drive_url_r2: "备用外部链接（选填）",
    lbl_dl_ttl: "下载直链有效期（分钟）",
    lbl_bind_ip: "下载直链绑定领链人 IP",
    sec_items_title: "📦 档位与发放管理",
    sec_items_sub: "",
    btn_add_item: "＋ 新建独立链接",
    post_link_label: "发放链接：",
    direct_link_label: "直跳链接：",
    btn_copy_page: "复制链接",
    btn_copy_direct: "复制直跳",
    btn_del_item: "删除",
    lbl_page_title: "页面标题",
    lbl_page_sub: "副标题（选填）",
    lbl_item_enabled: "开放领取",
    lbl_allow_tier: "启用档位：",
    lbl_drive_url: "网盘链接（选填）",
    lbl_extract_code: "提取码（选填）",
    lbl_tier_note: "备注 / 解压密码（选填）",
    perks_toggle_title: "🎁 附加福利与备用链接",
    perks_configured_badge: "已启用",
    btn_add_extra_link: "＋ 添加链接",
    ph_extra_label: "名称（如 Discord / 备用盘）",
    ph_extra_code: "提取码（选填）",
    lbl_custom_title: "福利栏标题（选填）",
    ph_custom_title: "例如：🎁 专属附加福利",
    lbl_custom_content: "福利说明（网址自动可点击）",
    ph_custom_content: "填写群链接、口令或其他专属说明...",
    sec_gate_title: "🛡️ 安全与黑名单",
    sec_gate_sub: "",
    lbl_daily_limit: "单账号 24h 下载上限（0 为不限）",
    lbl_blocked_uids: "🚫 封禁黑名单（支持勾选或按住鼠标拖选批量解封）",
    ban_picker_ph: "＋ 从近期会员中选择拉黑...",
    ban_manual_ph: "输入 UID 或会员邮箱...",
    ban_btn_add: "＋ 拉黑",
    ban_sel_all: "全选",
    ban_btn_batch_unban: "🔓 批量解封 ({count})",
    ban_empty_hint: "暂无封禁账号。",
    ban_unknown_user: "手动添加",
    ban_no_email: "无邮箱记录",
    lbl_allow_trial: "允许免费试用期（Free Trial）领取",
    sec_logs_title: "📋 访问与发链日志",
    sec_logs_sub: "",
    tab_recent100: "📡 最近动态",
    tab_proof90d: "🏛️ 90天发货凭证",
    stat_recent100: "最近动态",
    stat_total: "90天发货凭证",
    stat_burst: "高频连登预警",
    stat_multi_ip: "多 IP 共享预警",
    status_ok: "✅ 已发放",
    status_deny: "⛔ 已拦截",
    search_placeholder: "搜索 UID / 邮箱 / 昵称 / 项目...",
    btn_export_csv: "📥 导出 CSV",
    btn_clear_logs: "清空",
    col_time_feed: "时间 (UTC)",
    col_status: "状态",
    col_detail: "详情",
    col_ip_single: "来源 IP",
    col_time: "最近 / 首次 (UTC)",
    col_item: "项目",
    col_user: "会员 (UID & 邮箱)",
    col_burst: "访问统计",
    col_tier: "发放内容",
    col_ips: "IP 记录",
    col_actions: "操作",
    btn_copy_proof: "复制凭证",
    btn_ban: "拉黑",
    btn_unban: "解封",
    no_recent_logs: "暂无动态记录。",
    no_logs: "暂无发货凭证记录。",
    toast_saved: "✅ 设置已保存",
    toast_copied: "✅ 已复制",
    prompt_slug: "输入新链接短标识（如 mod-v2）：",
    confirm_del_item: "确定删除链接 [{key}] 吗？",
    confirm_clear_recent: "确定清空最近动态吗？（90 天发货凭证不会删除）",
    confirm_clear_logs: "确定清空全部 90 天发货凭证吗？",
  },
  "zh-TW": {
    login_badge: "ADMIN",
    login_title: "創作者管理後台",
    login_desc: "請使用 Patreon 創作者本人帳號登入。",
    login_btn: "使用 Patreon 登入",
    back_front: "返回領取頁",
    not_owner_title: "無存取權限",
    not_owner_desc: "僅限本頻道創作者本人存取。",
    nav_title: "管理後台",
    creator_pill: "創作者",
    btn_save_all: "💾 儲存設定",
    btn_sync_tiers: "🔄 同步方案",
    btn_preview_front: "👀 預覽前台",
    btn_logout: "登出",
    sec_r2_title: "🗄️ Cloudflare R2 網盤",
    sec_r2_sub: "",
    r2_used_label: "已用空間",
    r2_free_label: "剩餘免費空間 (共 10 GB)",
    r2_overage_fee_label: "超額預估月費 ($0.015/GB)",
    r2_count_label: "檔案總數",
    r2_est_label: "預計還可存 (依80MB)",
    r2_overage_unl_label: "彈性擴容已開啟 ($0.15/10GB)",
    lbl_allow_r2_overage: "允許超 10GB 付費擴容 ($0.015/GB·月)",
    r2_tab_all: "🗂️ 全部檔案",
    r2_tab_root: "📂 根目錄",
    r2_btn_new_folder: "＋ 新增資料夾",
    r2_btn_del_folder: "🗑️ 刪除資料夾 [{folder}]",
    r2_prompt_folder: "輸入新資料夾名稱（如 BASIC、VIP）：",
    r2_confirm_del_folder_empty: "確定移除空資料夾 [{folder}] 嗎？",
    r2_confirm_del_folder_files: "⚠️ 資料夾 [{folder}] 內含 {count} 個檔案，確定連同檔案永久刪除嗎？",
    r2_upload_target: "📂 上傳位置：{target}",
    r2_target_root: "根目錄",
    r2_drop_title: "📤 拖曳 .zip / .7z / .rar 壓縮檔至此上傳，或點擊選取檔案",
    r2_drop_sub: "支援多檔案批次上傳 · 大檔案自動分片續傳",
    r2_btn_refresh: "🔄 重新整理",
    r2_btn_cancel_up: "取消上傳",
    r2_uploading: "正在上傳 {name}（{pct}% · {done} / {total}）...",
    r2_upload_done: "✅ {name} 上傳完成",
    r2_filter_ph: "🔍 搜尋檔案名稱...",
    r2_col_name: "檔案名稱",
    r2_col_folder: "資料夾",
    r2_col_size: "大小",
    r2_col_date: "上傳時間 (UTC)",
    r2_col_bound: "綁定方案",
    r2_col_act: "操作",
    r2_unbound: "未綁定",
    r2_move_ph: "📂 移至...",
    r2_move_root: "📂 根目錄",
    r2_moved_toast: "✅ 已移至 {dest}",
    r2_btn_test_dl: "測試下載",
    r2_btn_del: "刪除",
    r2_no_files: "目前目錄尚無檔案。",
    r2_confirm_del: "確定永久刪除 [{key}] 嗎？{boundWarn}",
    r2_bound_warn: "\n\n⚠️ 目前已綁定至：{where}",
    lbl_r2_tier_files: "🗄️ 綁定 R2 資料夾或檔案：",
    r2_select_placeholder: "＋ 選取資料夾或檔案...",
    r2_opt_group_folders: "📁 資料夾（新上傳自動同步）",
    r2_opt_group_files: "📦 單一檔案",
    r2_chip_folder_prefix: "📁 ",
    r2_folder_count_suffix: " ({count})",
    lbl_drive_url_r2: "備用外部連結（選填）",
    lbl_dl_ttl: "下載連結有效分鐘數",
    lbl_bind_ip: "下載連結綁定領取人 IP",
    sec_items_title: "📦 方案與發放管理",
    sec_items_sub: "",
    btn_add_item: "＋ 新增獨立連結",
    post_link_label: "發放連結：",
    direct_link_label: "直跳連結：",
    btn_copy_page: "複製連結",
    btn_copy_direct: "複製直跳",
    btn_del_item: "刪除",
    lbl_page_title: "頁面標題",
    lbl_page_sub: "副標題（選填）",
    lbl_item_enabled: "開放領取",
    lbl_allow_tier: "啟用方案：",
    lbl_drive_url: "雲端連結（選填）",
    lbl_extract_code: "提取碼（選填）",
    lbl_tier_note: "備註 / 解壓密碼（選填）",
    perks_toggle_title: "🎁 附加福利與備用連結",
    perks_configured_badge: "已啟用",
    btn_add_extra_link: "＋ 新增連結",
    ph_extra_label: "名稱（如 Discord / 備用雲端）",
    ph_extra_code: "提取碼（選填）",
    lbl_custom_title: "福利欄標題（選填）",
    ph_custom_title: "例如：🎁 專屬附加福利",
    lbl_custom_content: "福利說明（網址自動可點擊）",
    ph_custom_content: "填寫群組邀請連結、通關密語或其他說明...",
    sec_gate_title: "🛡️ 安全與黑名單",
    sec_gate_sub: "",
    lbl_daily_limit: "單一帳號 24h 下載上限（0 為不限）",
    lbl_blocked_uids: "🚫 封鎖黑名單（支援勾選或拖曳框選批次解封）",
    ban_picker_ph: "＋ 從近期會員中選取封鎖...",
    ban_manual_ph: "輸入 UID 或會員信箱...",
    ban_btn_add: "＋ 封鎖",
    ban_sel_all: "全選",
    ban_btn_batch_unban: "🔓 批次解封 ({count})",
    ban_empty_hint: "尚無封鎖帳號。",
    ban_unknown_user: "手動新增",
    ban_no_email: "無信箱紀錄",
    lbl_allow_trial: "允許免費試用期（Free Trial）領取",
    sec_logs_title: "📋 存取與發放紀錄",
    sec_logs_sub: "",
    tab_recent100: "📡 最近動態",
    tab_proof90d: "🏛️ 90天發貨憑證",
    stat_recent100: "最近動態",
    stat_total: "90天發貨憑證",
    stat_burst: "高頻連登預警",
    stat_multi_ip: "多 IP 共用預警",
    status_ok: "✅ 已發放",
    status_deny: "⛔ 已攔截",
    search_placeholder: "搜尋 UID / 信箱 / 名稱 / 項目...",
    btn_export_csv: "📥 匯出 CSV",
    btn_clear_logs: "清空",
    col_time_feed: "時間 (UTC)",
    col_status: "狀態",
    col_detail: "詳情",
    col_ip_single: "來源 IP",
    col_time: "最近 / 首次 (UTC)",
    col_item: "項目",
    col_user: "會員 (UID & 信箱)",
    col_burst: "存取統計",
    col_tier: "發放內容",
    col_ips: "IP 紀錄",
    col_actions: "操作",
    btn_copy_proof: "複製憑證",
    btn_ban: "封鎖",
    btn_unban: "解封",
    no_recent_logs: "尚無動態紀錄。",
    no_logs: "尚無發貨憑證紀錄。",
    toast_saved: "✅ 設定已儲存",
    toast_copied: "✅ 已複製",
    prompt_slug: "輸入新連結短代碼（如 mod-v2）：",
    confirm_del_item: "確定刪除連結 [{key}] 嗎？",
    confirm_clear_recent: "確定清空最近動態嗎？（90 天憑證不會刪除）",
    confirm_clear_logs: "確定清空全部 90 天發貨憑證嗎？",
  },
  ja: {
    login_badge: "ADMIN",
    login_title: "管理コンソール",
    login_desc: "Patreon クリエイターアカウントでログインしてください。",
    login_btn: "Patreon でログイン",
    back_front: "配布ページへ戻る",
    not_owner_title: "権限がありません",
    not_owner_desc: "オーナー本人のみアクセス可能です。",
    nav_title: "管理コンソール",
    creator_pill: "クリエイター",
    btn_save_all: "💾 保存",
    btn_sync_tiers: "🔄 プラン同期",
    btn_preview_front: "👀 プレビュー",
    btn_logout: "ログアウト",
    sec_r2_title: "🗄️ Cloudflare R2 ストレージ",
    sec_r2_sub: "",
    r2_used_label: "使用容量",
    r2_free_label: "無料残り容量 (10 GB)",
    r2_overage_fee_label: "超過分の月額目安 ($0.015/GB)",
    r2_count_label: "ファイル数",
    r2_est_label: "残り目安 (~80MB換算)",
    r2_overage_unl_label: "従量拡張オン ($0.15/10GB)",
    lbl_allow_r2_overage: "10GB 超過の従量課金を許可 ($0.015/GB・月)",
    r2_tab_all: "🗂️ すべて",
    r2_tab_root: "📂 ルート",
    r2_btn_new_folder: "＋ フォルダ作成",
    r2_btn_del_folder: "🗑️ [{folder}] を削除",
    r2_prompt_folder: "フォルダ名を入力（例: BASIC, VIP）：",
    r2_confirm_del_folder_empty: "空フォルダ [{folder}] を削除しますか？",
    r2_confirm_del_folder_files: "⚠️ [{folder}] 内の {count} 件のファイルもすべて完全に削除しますか？",
    r2_upload_target: "📂 保存先：{target}",
    r2_target_root: "ルート",
    r2_drop_title: "📤 .zip / .7z / .rar をここにドロップ、またはクリックして選択",
    r2_drop_sub: "一括アップロード・自動分割対応",
    r2_btn_refresh: "🔄 更新",
    r2_btn_cancel_up: "キャンセル",
    r2_uploading: "{name} をアップロード中 ({pct}% · {done} / {total})...",
    r2_upload_done: "✅ {name} アップロード完了",
    r2_filter_ph: "🔍 ファイル名を検索...",
    r2_col_name: "ファイル名",
    r2_col_folder: "フォルダ",
    r2_col_size: "サイズ",
    r2_col_date: "日時 (UTC)",
    r2_col_bound: "割当プラン",
    r2_col_act: "操作",
    r2_unbound: "未割当",
    r2_move_ph: "📂 移動...",
    r2_move_root: "📂 ルート",
    r2_moved_toast: "✅ {dest} へ移動しました",
    r2_btn_test_dl: "テストDL",
    r2_btn_del: "削除",
    r2_no_files: "ファイルがありません。",
    r2_confirm_del: "[{key}] を完全に削除しますか？{boundWarn}",
    r2_bound_warn: "\n\n⚠️ 割当中のプラン：{where}",
    lbl_r2_tier_files: "🗄️ R2 フォルダ / ファイル割当：",
    r2_select_placeholder: "＋ フォルダまたはファイルを選択...",
    r2_opt_group_folders: "📁 フォルダ（新規追加も自動同期）",
    r2_opt_group_files: "📦 個別ファイル",
    r2_chip_folder_prefix: "📁 ",
    r2_folder_count_suffix: " ({count})",
    lbl_drive_url_r2: "予備クラウド URL（任意）",
    lbl_dl_ttl: "ダウンロードリンク有効時間（分）",
    lbl_bind_ip: "ダウンロードリンクを認証時 IP に固定",
    sec_items_title: "📦 プラン・配布管理",
    sec_items_sub: "",
    btn_add_item: "＋ 個別リンク追加",
    post_link_label: "配布 URL：",
    direct_link_label: "直認証 URL：",
    btn_copy_page: "URL コピー",
    btn_copy_direct: "直URL コピー",
    btn_del_item: "削除",
    lbl_page_title: "ページタイトル",
    lbl_page_sub: "サブタイトル（任意）",
    lbl_item_enabled: "公開中",
    lbl_allow_tier: "対象プラン：",
    lbl_drive_url: "クラウド URL（任意）",
    lbl_extract_code: "合言葉（任意）",
    lbl_tier_note: "メモ / 解凍パスワード（任意）",
    perks_toggle_title: "🎁 追加特典・予備リンク",
    perks_configured_badge: "設定済",
    btn_add_extra_link: "＋ リンク追加",
    ph_extra_label: "名称（例：Discord / ミラー）",
    ph_extra_code: "コード（任意）",
    lbl_custom_title: "特典タイトル（任意）",
    ph_custom_title: "例：🎁 限定特典",
    lbl_custom_content: "特典案内テキスト",
    ph_custom_content: "招待リンクや案内を入力...",
    sec_gate_title: "🛡️ セキュリティ & ブロック管理",
    sec_gate_sub: "",
    lbl_daily_limit: "24h ダウンロード上限数（0=無制限）",
    lbl_blocked_uids: "🚫 ブロックリスト（ドラッグ選択で一括解除可）",
    ban_picker_ph: "＋ 最近の会員から選択してブロック...",
    ban_manual_ph: "UID またはメールを入力...",
    ban_btn_add: "＋ ブロック",
    ban_sel_all: "全選択",
    ban_btn_batch_unban: "🔓 一括解除 ({count})",
    ban_empty_hint: "ブロック中のアカウントはありません。",
    ban_unknown_user: "手動追加",
    ban_no_email: "メール記録なし",
    lbl_allow_trial: "無料トライアル（Free Trial）を許可",
    sec_logs_title: "📋 アクセス・配布ログ",
    sec_logs_sub: "",
    tab_recent100: "📡 最近の履歴",
    tab_proof90d: "🏛️ 90日間英語証跡",
    stat_recent100: "最近の履歴",
    stat_total: "90日間英語証跡",
    stat_burst: "連続ログイン警告",
    stat_multi_ip: "複数 IP 警告",
    status_ok: "✅ 配布済",
    status_deny: "⛔ 拒否",
    search_placeholder: "UID / メール / 名前 / 項目検索...",
    btn_export_csv: "📥 CSV 出力",
    btn_clear_logs: "消去",
    col_time_feed: "日時 (UTC)",
    col_status: "状態",
    col_detail: "詳細",
    col_ip_single: "IP",
    col_time: "最終 / 初回 (UTC)",
    col_item: "項目",
    col_user: "会員 (UID & メール)",
    col_burst: "アクセス統計",
    col_tier: "配布内容",
    col_ips: "IP 履歴",
    col_actions: "操作",
    btn_copy_proof: "証跡コピー",
    btn_ban: "ブロック",
    btn_unban: "解除",
    no_recent_logs: "履歴はまだありません。",
    no_logs: "証跡データはまだありません。",
    toast_saved: "✅ 保存しました",
    toast_copied: "✅ コピーしました",
    prompt_slug: "リンク識別子を入力（例: mod-v2）：",
    confirm_del_item: "リンク [{key}] を削除しますか？",
    confirm_clear_recent: "最近の履歴を消去しますか？（英語証跡は保持されます）",
    confirm_clear_logs: "90日間英語証跡をすべて消去しますか？",
  },
  ko: {
    login_badge: "ADMIN",
    login_title: "관리 콘솔",
    login_desc: "Patreon 크리에이터 계정으로 로그인하세요.",
    login_btn: "Patreon 로그인",
    back_front: "포털로 돌아가기",
    not_owner_title: "접근 권한 없음",
    not_owner_desc: "채널 소유자 본인만 접근할 수 있습니다.",
    nav_title: "관리 콘솔",
    creator_pill: "크리에이터",
    btn_save_all: "💾 설정 저장",
    btn_sync_tiers: "🔄 등급 동기화",
    btn_preview_front: "👀 미리보기",
    btn_logout: "로그아웃",
    sec_r2_title: "🗄️ Cloudflare R2 스토리지",
    sec_r2_sub: "",
    r2_used_label: "사용 용량",
    r2_free_label: "무료 남은 용량 (10 GB)",
    r2_overage_fee_label: "초과 예상 월요금 ($0.015/GB)",
    r2_count_label: "전체 파일",
    r2_est_label: "추가 가능 (~80MB 기준)",
    r2_overage_unl_label: "탄력 확장 켜짐 ($0.15/10GB)",
    lbl_allow_r2_overage: "10GB 초과 유료 확장 허용 ($0.015/GB·월)",
    r2_tab_all: "🗂️ 전체",
    r2_tab_root: "📂 루트",
    r2_btn_new_folder: "＋ 새 폴더",
    r2_btn_del_folder: "🗑️ [{folder}] 삭제",
    r2_prompt_folder: "폴더 이름 입력 (예: BASIC, VIP):",
    r2_confirm_del_folder_empty: "빈 폴더 [{folder}] 항목을 삭제하시겠습니까?",
    r2_confirm_del_folder_files: "⚠️ [{folder}] 폴더 내 {count}개 파일도 함께 영구 삭제하시겠습니까?",
    r2_upload_target: "📂 업로드 위치: {target}",
    r2_target_root: "루트",
    r2_drop_title: "📤 .zip / .7z / .rar 파일을 여기에 드래그하거나 클릭하여 선택",
    r2_drop_sub: "일괄 업로드 및 자동 분할 지원",
    r2_btn_refresh: "🔄 새로고침",
    r2_btn_cancel_up: "업로드 취소",
    r2_uploading: "{name} 업로드 중 ({pct}% · {done} / {total})...",
    r2_upload_done: "✅ {name} 업로드 완료",
    r2_filter_ph: "🔍 파일명 검색...",
    r2_col_name: "파일명",
    r2_col_folder: "폴더",
    r2_col_size: "크기",
    r2_col_date: "업로드 시간 (UTC)",
    r2_col_bound: "연결 등급",
    r2_col_act: "작업",
    r2_unbound: "미연결",
    r2_move_ph: "📂 이동...",
    r2_move_root: "📂 루트",
    r2_moved_toast: "✅ {dest}(으)로 이동됨",
    r2_btn_test_dl: "테스트 DL",
    r2_btn_del: "삭제",
    r2_no_files: "파일이 없습니다.",
    r2_confirm_del: "[{key}] 파일을 영구 삭제하시겠습니까?{boundWarn}",
    r2_bound_warn: "\n\n⚠️ 연결된 등급: {where}",
    lbl_r2_tier_files: "🗄️ R2 폴더 / 파일 연결:",
    r2_select_placeholder: "＋ 폴더 또는 파일 선택...",
    r2_opt_group_folders: "📁 폴더 (자동 동기화)",
    r2_opt_group_files: "📦 개별 파일",
    r2_chip_folder_prefix: "📁 ",
    r2_folder_count_suffix: " ({count})",
    lbl_drive_url_r2: "보조 클라우드 URL (선택)",
    lbl_dl_ttl: "다운로드 링크 유효 시간 (분)",
    lbl_bind_ip: "다운로드 링크를 인증 IP에 고정",
    sec_items_title: "📦 등급 및 배포 관리",
    sec_items_sub: "",
    btn_add_item: "＋ 개별 링크 추가",
    post_link_label: "배포 URL:",
    direct_link_label: "직접 인증 URL:",
    btn_copy_page: "링크 복사",
    btn_copy_direct: "직접 링크 복사",
    btn_del_item: "삭제",
    lbl_page_title: "페이지 제목",
    lbl_page_sub: "부제목 (선택)",
    lbl_item_enabled: "활성화",
    lbl_allow_tier: "허용 등급:",
    lbl_drive_url: "클라우드 URL (선택)",
    lbl_extract_code: "비밀번호 (선택)",
    lbl_tier_note: "메모 / 압축 암호 (선택)",
    perks_toggle_title: "🎁 추가 혜택 및 보조 링크",
    perks_configured_badge: "활성",
    btn_add_extra_link: "＋ 링크 추가",
    ph_extra_label: "명칭 (예: 디스코드 / 보조 링크)",
    ph_extra_code: "코드 (선택)",
    lbl_custom_title: "혜택 제목 (선택)",
    ph_custom_title: "예: 🎁 전용 추가 혜택",
    lbl_custom_content: "혜택 안내 (URL 자동 링크)",
    ph_custom_content: "초대 링크나 안내 사항을 입력하세요...",
    sec_gate_title: "🛡️ 보안 및 차단 관리",
    sec_gate_sub: "",
    lbl_daily_limit: "24h 계정당 다운로드 상한 (0=무제한)",
    lbl_blocked_uids: "🚫 블랙리스트 (드래그하여 다중 선택 해제 가능)",
    ban_picker_ph: "＋ 최근 회원 중에서 선택해 차단...",
    ban_manual_ph: "UID 또는 이메일 입력...",
    ban_btn_add: "＋ 차단",
    ban_sel_all: "전체 선택",
    ban_btn_batch_unban: "🔓 선택 해제 ({count})",
    ban_empty_hint: "차단된 계정이 없습니다.",
    ban_unknown_user: "수동 추가",
    ban_no_email: "이메일 없음",
    lbl_allow_trial: "무료 체험(Free Trial) 허용",
    sec_logs_title: "📋 접근 및 배포 로그",
    sec_logs_sub: "",
    tab_recent100: "📡 최근 활동",
    tab_proof90d: "🏛️ 90일 영문 증빙",
    stat_recent100: "최근 활동",
    stat_total: "90일 영문 증빙",
    stat_burst: "연속 로그인 경고",
    stat_multi_ip: "다중 IP 경고",
    status_ok: "✅ 지급됨",
    status_deny: "⛔ 차단됨",
    search_placeholder: "UID / 이메일 / 이름 / 항목 검색...",
    btn_export_csv: "📥 CSV 내보내기",
    btn_clear_logs: "비우기",
    col_time_feed: "시간 (UTC)",
    col_status: "상태",
    col_detail: "상세",
    col_ip_single: "IP",
    col_time: "최근 / 최초 (UTC)",
    col_item: "항목",
    col_user: "회원 (UID & 이메일)",
    col_burst: "접속 통계",
    col_tier: "지급 내용",
    col_ips: "IP 기록",
    col_actions: "작업",
    btn_copy_proof: "증빙 복사",
    btn_ban: "차단",
    btn_unban: "해제",
    no_recent_logs: "최근 활동 기록이 없습니다.",
    no_logs: "지급 증빙 기록이 없습니다.",
    toast_saved: "✅ 저장되었습니다",
    toast_copied: "✅ 복사되었습니다",
    prompt_slug: "새 링크 식별자 입력 (예: mod-v2):",
    confirm_del_item: "링크 [{key}] 항목을 삭제하시겠습니까?",
    confirm_clear_recent: "최근 활동 기록을 비우시겠습니까? (90일 증빙은 유지됩니다)",
    confirm_clear_logs: "90일 영문 증빙을 모두 비우시겠습니까?",
  },
};

function detectLang(request) {
  const url = new URL(request.url);
  const q = url.searchParams.get("lang");
  const validCodes = new Set(SUPPORTED_LANGS.map((l) => l.code));
  if (q && validCodes.has(q)) return q;

  const accept = (request.headers.get("Accept-Language") || "").toLowerCase();
  for (const part of accept.split(",")) {
    const tag = part.split(";")[0].trim();
    if (!tag) continue;
    if (tag.startsWith("ja")) return "ja";
    if (tag.startsWith("ko")) return "ko";
    if (tag === "zh-tw" || tag === "zh-hk" || tag === "zh-mo" || tag.includes("hant")) return "zh-TW";
    if (tag.startsWith("zh")) return "zh-CN";
    if (tag.startsWith("en")) return "en";
  }
  return "en";
}

function fmtI18n(template, vars = {}) {
  return String(template || "").replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ""));
}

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
