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
    btn_login: "使用 Patreon 账号登录验证",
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
    btn_login: "使用 Patreon 帳號登入驗證",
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
    login_badge: "CREATOR ADMIN",
    login_title: "Creator Reward Link Console",
    login_desc: "Sign in with your Creator Patreon account. No separate password required (non-owners are automatically rejected).",
    login_btn: "Sign in with Creator Patreon",
    back_front: "Back to Subscriber Portal",
    not_owner_title: "Creator Permission Required",
    not_owner_desc: "This console is restricted to the Patreon campaign owner only.",
    nav_title: "Reward Link Admin",
    creator_pill: "Creator",
    btn_save_all: "💾 Save All Changes",
    btn_sync_tiers: "🔄 Sync Tiers",
    btn_preview_front: "👀 Preview Portal",
    btn_logout: "Log Out",
    sec_r2_title: "🗄️ Cloudflare R2 Cloud Storage, Folders & MOD Manager",
    sec_r2_sub: "Free 10.00 GB storage & $0 global bandwidth! Create folders (e.g. Basic / VIP) and bind a whole folder to a tier once — any new MODs uploaded into that folder are unlocked automatically!",
    r2_used_label: "Used Storage",
    r2_free_label: "Free Remaining (of 10.00 GB)",
    r2_count_label: "Stored MOD Files",
    r2_est_label: "Est. ~80 MB MODs Left",
    r2_tab_all: "🗂️ All Files",
    r2_tab_root: "📂 Root (Unfiled)",
    r2_btn_new_folder: "＋ New Folder",
    r2_btn_del_folder: "🗑️ Delete Current Folder [{folder}]",
    r2_prompt_folder: "Enter new folder name (e.g. Basic, VIP, 2026-Mods):",
    r2_confirm_del_folder_empty: "Remove empty folder [{folder}]?",
    r2_confirm_del_folder_files: "⚠️ Folder [{folder}] contains {count} MOD file(s)! Permanently delete this folder AND all {count} files inside it?",
    r2_upload_target: "📂 Uploading into: {target}",
    r2_target_root: "Root (Unfiled — click a folder tab above to upload directly into a folder)",
    r2_drop_title: "📤 Drag & Drop MOD Archives (.zip / .7z / .rar) Here, or Click to Select",
    r2_drop_sub: "Batch multi-file upload · Automatic 15 MB chunked resume · Zero bandwidth cost",
    r2_btn_refresh: "🔄 Refresh R2 Space",
    r2_btn_cancel_up: "Cancel Upload",
    r2_uploading: "Uploading {name} ({pct}% · {done} / {total})...",
    r2_upload_done: "✅ Uploaded {name}!",
    r2_filter_ph: "🔍 Filter R2 files by name...",
    r2_col_name: "MOD Filename",
    r2_col_folder: "Folder",
    r2_col_size: "Size",
    r2_col_date: "Uploaded (UTC)",
    r2_col_bound: "Bound Tiers",
    r2_col_act: "Actions",
    r2_unbound: "Unassigned",
    r2_move_ph: "Move to...",
    r2_move_root: "📂 Root (Unfiled)",
    r2_moved_toast: "✅ Moved to {dest}",
    r2_btn_test_dl: "Test DL",
    r2_btn_del: "Delete",
    r2_no_files: "No MOD files in this view yet. Drag .zip or .7z archives into the upload box above!",
    r2_confirm_del: "Permanently delete [{key}] from R2 storage to free up space?{boundWarn}",
    r2_bound_warn: "\n\n⚠️ WARNING: This file is currently bound to active reward tier(s): {where}!",
    lbl_r2_tier_files: "🗄️ Direct R2 Folders / MOD Files for This Tier (Bind a folder once to auto-deliver all future uploads!):",
    r2_select_placeholder: "＋ Select an R2 Folder (recommended) or individual MOD file...",
    r2_opt_group_folders: "📁 Entire R2 Folders (Auto-includes all current & future MODs inside)",
    r2_opt_group_files: "📦 Individual MOD Files",
    r2_chip_folder_prefix: "📁 Folder: ",
    r2_folder_count_suffix: " ({count} files, auto-sync)",
    lbl_drive_url_r2: "External Backup Cloud URL (Optional — leave blank if using R2 above)",
    lbl_dl_ttl: "R2 Download Link Expiry (Minutes)",
    lbl_bind_ip: "Lock R2 download links to subscriber's verification IP (Recommended — blocks link sharing in chat groups)",
    sec_items_title: "📦 Cloud Drive Links & Reward Items",
    sec_items_sub: "Click 'Save All Changes' after editing URLs or passcodes. 'default' is the main entry; add separate items for individual posts.",
    btn_add_item: "＋ New Reward Link",
    post_link_label: "Patreon Post URL:",
    direct_link_label: "Direct OAuth URL:",
    btn_copy_page: "Copy Portal URL",
    btn_copy_direct: "Copy Direct URL",
    btn_del_item: "Delete Item",
    lbl_page_title: "Page Title (Shown to Subscribers)",
    lbl_page_sub: "Subtitle / Description (Optional)",
    lbl_item_enabled: "Active & Claimable (Uncheck to pause this link)",
    lbl_allow_tier: "Allow Tier:",
    lbl_drive_url: "Cloud Drive URL (Optional if using Custom Perks below)",
    lbl_extract_code: "Passcode / Extract Code (Optional)",
    lbl_tier_note: "Archive Password / Note for Subscribers (Optional)",
    perks_toggle_title: "🎁 Custom Perks & Extra Links (VIP Perks / Mirror Drives / Discord — Click to expand)",
    perks_configured_badge: "Configured",
    btn_add_extra_link: "＋ Add Extra Link / Mirror Drive",
    ph_extra_label: "Label (e.g. VIP Discord / Mirror Drive / PSD)",
    ph_extra_code: "Code / Invite (Optional)",
    lbl_custom_title: "Custom Perks Section Title (Optional)",
    ph_custom_title: "e.g. 🎁 Advanced VIP Perks & Private Server",
    lbl_custom_content: "Custom Perks Content (Multi-line supported, URLs become clickable automatically)",
    ph_custom_content: "Write any exclusive perks for this tier:\n• Private Discord / Group invite & passcode\n• Monthly poll / commission request form\n• Bonus PSD password or redemption codes...",
    sec_gate_title: "🛡️ Global Gate & UID Blocklist",
    sec_gate_sub: "Blocked Patreon numeric UIDs cannot claim any links (comma-separated).",
    lbl_blocked_uids: "Blocked Patreon UIDs (comma-separated)",
    lbl_allow_trial: "Allow 7-day Free Trial users to claim cloud links (Keep unchecked to prevent trial abuse)",
    sec_logs_title: "📋 Access Monitor & 90-Day English Delivery Proof",
    sec_logs_sub:
      "Tab 1 shows the rolling Recent 100 live events (both Delivered & Blocked, with bot/rapid-login counters). Tab 2 stores ONLY verified deliveries in English for 90 days (never overwritten by blocked attempts) for Patreon Support disputes. ⚠️ Never post patron emails or IPs publicly.",
    tab_recent100: "📡 Recent 100 Live Feed (Grants & Blocks)",
    tab_proof90d: "🏛️ 90-Day English Delivery Proofs (For Support)",
    stat_recent100: "Recent 100 Feed (Grants / Blocks)",
    stat_total: "90-Day Saved Proofs",
    stat_burst: "Bot / Rapid-Login Alerts",
    stat_multi_ip: "Multi-IP / Shared Alerts",
    status_ok: "✅ Delivered",
    status_deny: "⛔ Blocked",
    search_placeholder: "Filter by UID / Email / Name / Item...",
    btn_export_csv: "📥 Export English CSV",
    btn_clear_logs: "Clear Records",
    col_time_feed: "UTC Time",
    col_status: "Status",
    col_detail: "Tier / Block Reason (EN)",
    col_ip_single: "Client IP",
    col_time: "Last / First UTC",
    col_item: "Item",
    col_user: "Patreon User (UID & Email)",
    col_burst: "Logins & Bot/Burst Stats",
    col_tier: "Delivered Tier & URL",
    col_ips: "IP History (Country)",
    col_actions: "Actions",
    btn_copy_proof: "Copy EN Proof",
    btn_ban: "Block UID",
    btn_unban: "Unblock",
    no_recent_logs: "No live access or blocked events in the recent 100 feed yet.",
    no_logs: "No subscriber deliveries recorded yet (Creator's own preview logins are excluded so only real patron proofs are stored).",
    toast_saved: "✅ Saved! All cloud drive links are live immediately.",
    toast_copied: "✅ Copied to clipboard",
    prompt_slug: "Enter a short slug for the new reward (letters, numbers, hyphens, e.g. tangtang-v4):",
    confirm_del_item: "Delete reward item [{key}]?",
    confirm_clear_recent: "Clear the Recent 100 live feed? (Your 90-day English delivery proofs in Tab 2 will NOT be deleted)",
    confirm_clear_logs: "Clear ALL 90-day saved English delivery proofs? (Export CSV first if you want a backup)",
  },
  "zh-CN": {
    login_badge: "CREATOR ADMIN",
    login_title: "创作者发链管理后台",
    login_desc: "请使用您的 Patreon 创作者本人账号一键登录后台，无需额外设置密码（非频道所有者将被自动拒绝访问）。",
    login_btn: "使用创作者 Patreon 账号登录后台",
    back_front: "返回会员领链首页",
    not_owner_title: "无后台管理权限",
    not_owner_desc: "管理后台仅限本 Patreon 频道创作者所有者本人访问。",
    nav_title: "发链管理后台",
    creator_pill: "创作者",
    btn_save_all: "💾 保存全部设置",
    btn_sync_tiers: "🔄 同步档位",
    btn_preview_front: "👀 预览前台",
    btn_logout: "退出",
    sec_r2_title: "🗄️ Cloudflare R2 自建网盘空间、文件夹与 MOD 库管理",
    sec_r2_sub: "官方赠送 10.00 GB 永久免费空间 + 全球不限速 0 流量费！强烈建议按档位建文件夹（如 普通档 / 高级档）：下方档位只需绑定一次文件夹，以后把新 MOD 拖进对应文件夹就会自动对会员生效，无需再逐个勾选！",
    r2_used_label: "已用 R2 空间",
    r2_free_label: "免费剩余可用空间 (共 10.00 GB)",
    r2_count_label: "已存 MOD 文件总数",
    r2_est_label: "按 80MB/个 约还可存",
    r2_tab_all: "🗂️ 全部文件",
    r2_tab_root: "📂 根目录(未分类)",
    r2_btn_new_folder: "＋ 新建文件夹",
    r2_btn_del_folder: "🗑️ 删除当前文件夹 [{folder}]",
    r2_prompt_folder: "请输入新建文件夹名称（例如：Basic普通档、VIP高级档）：",
    r2_confirm_del_folder_empty: "确定要移除空文件夹 [{folder}] 吗？",
    r2_confirm_del_folder_files: "⚠️ 文件夹 [{folder}] 内还有 {count} 个 MOD 文件！确定要连同里面的 {count} 个文件一起永久删除释放空间吗？",
    r2_upload_target: "📂 当前上传存放位置：{target}",
    r2_target_root: "根目录（未分类 —— 点击上方文件夹标签可直接上传进对应文件夹！）",
    r2_drop_title: "📤 拖拽 MOD 压缩包（.zip / .7z / .rar）到此框上传，或点击选择文件",
    r2_drop_sub: "支持一次框选几十个包批量上传 · 大文件自动 15MB 分片带进度条 · 会员下载免密码且 0 流量费",
    r2_btn_refresh: "🔄 刷新空间与列表",
    r2_btn_cancel_up: "取消上传",
    r2_uploading: "正在分片上传 {name}（{pct}% · {done} / {total}）...",
    r2_upload_done: "✅ {name} 上传成功！",
    r2_filter_ph: "🔍 在当前列表中搜索 MOD 文件名...",
    r2_col_name: "MOD 文件名",
    r2_col_folder: "所属文件夹",
    r2_col_size: "体积大小",
    r2_col_date: "上传时间 (UTC)",
    r2_col_bound: "当前生效档位",
    r2_col_act: "操作",
    r2_unbound: "暂未绑定",
    r2_move_ph: "📂 移至文件夹...",
    r2_move_root: "📂 移回根目录",
    r2_moved_toast: "✅ 已移动至 {dest}",
    r2_btn_test_dl: "测试下载",
    r2_btn_del: "删除",
    r2_no_files: "当前位置还没有 MOD 文件，选中上方文件夹后把压缩包拖进虚线框即可批量上传！",
    r2_confirm_del: "确定要从 R2 云盘中永久删除 [{key}] 释放存储空间吗？{boundWarn}",
    r2_bound_warn: "\n\n⚠️ 注意：该文件当前正通过【{where}】发放！",
    lbl_r2_tier_files: "🗄️ 本档位发放的 R2 文件夹 / 单文件（强烈推荐直接选整个文件夹，后续传新包自动生效！）：",
    r2_select_placeholder: "＋ 选择整个 R2 文件夹（一劳永逸）或单个 MOD 文件...",
    r2_opt_group_folders: "📁 按整个文件夹发放（推荐：文件夹内现有及日后新传的 MOD 自动包含）",
    r2_opt_group_files: "📦 按单个独立文件发放",
    r2_chip_folder_prefix: "📁 整个文件夹：",
    r2_folder_count_suffix: "（当前含 {count} 个文件 · 自动同步新包）",
    lbl_drive_url_r2: "外部备用网盘地址 URL（选填——若已选上方 R2 文件夹/文件，此处可直接留空！）",
    lbl_dl_ttl: "R2 动态下载直链有效时长（分钟，到期自动报废）",
    lbl_bind_ip: "将 R2 下载直链绑死领链人当前 IP（强烈建议开启：内鬼把直链发到群里别人点开直接 403 拒绝）",
    sec_items_title: "📦 网盘地址与作品链接管理",
    sec_items_sub: "修改网盘链接或提取码后点「保存全部设置」立即生效。default 为默认主入口；发新作品时可新建独立专属链接。",
    btn_add_item: "＋ 新增独立作品链接",
    post_link_label: "Patreon 帖子发放链接：",
    direct_link_label: "免着陆页直跳版：",
    btn_copy_page: "复制展示页链接",
    btn_copy_direct: "复制直跳链接",
    btn_del_item: "删除此作品",
    lbl_page_title: "页面标题（会员看到的标题）",
    lbl_page_sub: "副标题说明（选填）",
    lbl_item_enabled: "开放领取中（取消勾选可临时关闭该链接）",
    lbl_allow_tier: "允许档位：",
    lbl_drive_url: "主网盘地址 URL（选填，若仅发下方自定义福利可留空）",
    lbl_extract_code: "提取码 / 访问密码（选填）",
    lbl_tier_note: "给该档位会员的备注 / 解压密码（选填）",
    perks_toggle_title: "🎁 自定义专属福利区（高档位附加福利 / 多网盘分流 / 私密群号口令 — 点击展开）",
    perks_configured_badge: "已配置附加福利",
    btn_add_extra_link: "＋ 添加额外福利链接 / 备用网盘",
    ph_extra_label: "福利名称（如：百度盘分流 / VIP群 / PSD源文件）",
    ph_extra_code: "提取码/邀请码（选填）",
    lbl_custom_title: "自定义福利栏标题（选填）",
    ph_custom_title: "例如：🎁 Advanced 高档位专属福利 & 私密群通道",
    lbl_custom_content: "自定义福利图文说明（支持多行排版，填入网址会自动变成可点击链接）",
    ph_custom_content: "可自由填写该档位专属的任何其他福利：\n• VIP 私密 QQ群 / Discord 邀请链接与入群暗号\n• 本月高档位专属点单 / 投票表单地址\n• 源文件解压密码、兑换码或特别说明...",
    sec_gate_title: "🛡️ 全局门禁与黑名单设置",
    sec_gate_sub: "被封禁的 Patreon 数字 UID 将无法领取任何网盘地址（多个 UID 用英文逗号分隔）。",
    lbl_blocked_uids: "封禁 Patreon UID 黑名单（逗号分隔）",
    lbl_allow_trial: "允许 7 天免费试用期（Free Trial）用户领取网盘地址（默认建议关闭防白嫖）",
    sec_logs_title: "📋 实时访问拦截监控 & 90 天纯英文成功发放存证库",
    sec_logs_sub:
      "【最近 100 条实时动态】完整展示每次成功发链与被拦截记录（含连登与机器人统计，满 100 条自动滚动，不长期占空间）；【90 天纯英文发放存证】单独永久保护所有已成功发货的纯英文凭证（绝不会被拦截记录冲掉），专供提交 Patreon 英文客服举证。⚠️ 严禁将邮箱或 IP 公开晒到群组。",
    tab_recent100: "📡 最近 100 条领链与拦截动态",
    tab_proof90d: "🏛️ 已成功发放英文存证库 (保留90天)",
    stat_recent100: "最近 100 条动态 (发链 / 拦截)",
    stat_total: "90天英文发货存证数",
    stat_burst: "高频连登 / 疑似机器人",
    stat_multi_ip: "多 IP / 跨国共享预警",
    status_ok: "✅ 已发链",
    status_deny: "⛔ 已拦截",
    search_placeholder: "按 UID / 邮箱 / 用户名 / 作品筛选...",
    btn_export_csv: "📥 导出全量英文 CSV 证据表",
    btn_clear_logs: "清空记录",
    col_time_feed: "时间 (UTC)",
    col_status: "状态",
    col_detail: "解锁档位 / 拦截原因 (EN)",
    col_ip_single: "来源 IP",
    col_time: "Last / First UTC",
    col_item: "Item",
    col_user: "Patreon User (UID & Email)",
    col_burst: "连登统计 & 机器人检测",
    col_tier: "Delivered Tier & URL",
    col_ips: "IP History (Country)",
    col_actions: "Actions",
    btn_copy_proof: "Copy EN Proof",
    btn_ban: "拉黑 UID",
    btn_unban: "解除拉黑",
    no_recent_logs: "最近 100 条动态暂无记录（有人尝试领链或被拦截时会立即显示在这里）。",
    no_logs: "90天存证库暂无订户领取记录（创作者本人预览已自动排除，正式付费会员成功领链后会自动在此保存 90 天纯英文凭证）。",
    toast_saved: "✅ 保存成功！所有新网盘地址已实时生效",
    toast_copied: "✅ 已复制到剪贴板",
    prompt_slug: "请输入新作品的英文/数字短标识（例如 tangtang-v4）：",
    confirm_del_item: "确定要删除作品链接 [{key}] 吗？",
    confirm_clear_recent: "确定要清空「最近 100 条实时与拦截动态」吗？（放心，第二个标签页里的 90 天纯英文成功发放存证不会被删除）",
    confirm_clear_logs: "确定要清空「90 天纯英文成功发放存证库」吗？（清空前强烈建议先导出 CSV 备份）",
  },
  "zh-TW": {
    login_badge: "CREATOR ADMIN",
    login_title: "創作者發鏈管理後台",
    login_desc: "請使用您的 Patreon 創作者本人帳號一鍵登入後台，無需額外設定密碼（非頻道擁有者將自動拒絕存取）。",
    login_btn: "使用創作者 Patreon 帳號登入後台",
    back_front: "返回會員領鏈首頁",
    not_owner_title: "無後台管理權限",
    not_owner_desc: "管理後台僅限本 Patreon 頻道擁有者本人存取。",
    nav_title: "發鏈管理後台",
    creator_pill: "創作者",
    btn_save_all: "💾 儲存全部設定",
    btn_sync_tiers: "🔄 同步方案",
    btn_preview_front: "👀 預覽前台",
    btn_logout: "登出",
    sec_r2_title: "🗄️ Cloudflare R2 自建雲端空間、資料夾與 MOD 檔案庫管理",
    sec_r2_sub: "免費提供 10.00 GB 儲存空間 + 全球不限速 0 流量費！建議依方案建立資料夾（如 普通檔 / 高級檔）：下方方案只需綁定一次資料夾，日後上傳至該資料夾的新 MOD 將自動對會員生效！",
    r2_used_label: "已用 R2 空間",
    r2_free_label: "免費剩餘可用空間 (共 10.00 GB)",
    r2_count_label: "已存 MOD 檔案總數",
    r2_est_label: "以 80MB/個 約還可存",
    r2_tab_all: "🗂️ 全部檔案",
    r2_tab_root: "📂 根目錄(未分類)",
    r2_btn_new_folder: "＋ 新增資料夾",
    r2_btn_del_folder: "🗑️ 刪除目前資料夾 [{folder}]",
    r2_prompt_folder: "請輸入新資料夾名稱（例如：Basic普通檔、VIP高階檔）：",
    r2_confirm_del_folder_empty: "確定要移除空資料夾 [{folder}] 嗎？",
    r2_confirm_del_folder_files: "⚠️ 資料夾 [{folder}] 內還有 {count} 個 MOD 檔案！確定要連同裡面的檔案一起永久刪除嗎？",
    r2_upload_target: "📂 目前上傳存放位置：{target}",
    r2_target_root: "根目錄（未分類 —— 點選上方資料夾分頁可直接上傳至該資料夾！）",
    r2_drop_title: "📤 拖曳 MOD 壓縮檔（.zip / .7z / .rar）至此上傳，或點擊選擇檔案",
    r2_drop_sub: "支援批次多選上傳 · 大檔案自動 15MB 分片進度條 · 會員下載免密碼且 0 流量費",
    r2_btn_refresh: "🔄 重新整理空間",
    r2_btn_cancel_up: "取消上傳",
    r2_uploading: "正在分片上傳 {name}（{pct}% · {done} / {total}）...",
    r2_upload_done: "✅ {name} 上傳成功！",
    r2_filter_ph: "🔍 搜尋列表中的 MOD 檔案名稱...",
    r2_col_name: "MOD 檔案名稱",
    r2_col_folder: "所屬資料夾",
    r2_col_size: "大小",
    r2_col_date: "上傳時間 (UTC)",
    r2_col_bound: "目前生效方案",
    r2_col_act: "操作",
    r2_unbound: "尚未綁定",
    r2_move_ph: "📂 移至資料夾...",
    r2_move_root: "📂 移回根目錄",
    r2_moved_toast: "✅ 已移動至 {dest}",
    r2_btn_test_dl: "測試下載",
    r2_btn_del: "刪除",
    r2_no_files: "目前位置尚無 MOD 檔案，選取上方資料夾後將壓縮檔拖曳至虛線框即可批次上傳！",
    r2_confirm_del: "確定要從 R2 永久刪除 [{key}] 以釋放空間嗎？{boundWarn}",
    r2_bound_warn: "\n\n⚠️ 注意：此檔案目前正透過【{where}】發放中！",
    lbl_r2_tier_files: "🗄️ 此方案發放的 R2 資料夾 / 單一檔案（推薦直接選取整個資料夾，日後新包自動生效！）：",
    r2_select_placeholder: "＋ 選取整個 R2 資料夾（一勞永逸）或單一 MOD 檔案...",
    r2_opt_group_folders: "📁 依整個資料夾發放（推薦：自動包含現有與未來上傳的所有 MOD）",
    r2_opt_group_files: "📦 依單一檔案發放",
    r2_chip_folder_prefix: "📁 整個資料夾：",
    r2_folder_count_suffix: "（目前含 {count} 個檔案 · 自動同步新檔）",
    lbl_drive_url_r2: "外部備用雲端連結 URL（選填——若已選上方 R2 資料夾/檔案可直接留空！）",
    lbl_dl_ttl: "R2 動態下載直連有效分鐘數（逾時自動作廢）",
    lbl_bind_ip: "將 R2 下載直連綁定領取人目前 IP（強烈建議開啟：轉發至群組他人點擊直接 403 拒絕）",
    sec_items_title: "📦 雲端硬碟連結與作品管理",
    sec_items_sub: "修改連結或提取碼後點選「儲存全部設定」立即生效。default 為預設主入口；發布新作品時可新增獨立專屬連結。",
    btn_add_item: "＋ 新增獨立作品連結",
    post_link_label: "Patreon 貼文發放連結：",
    direct_link_label: "免著陸頁直跳版：",
    btn_copy_page: "複製展示頁連結",
    btn_copy_direct: "複製直跳連結",
    btn_del_item: "刪除此作品",
    lbl_page_title: "頁面標題（會員看到的標題）",
    lbl_page_sub: "副標題說明（選填）",
    lbl_item_enabled: "開放領取中（取消勾選可暫時關閉此連結）",
    lbl_allow_tier: "允許方案：",
    lbl_drive_url: "主雲端硬碟連結 URL（選填，若僅發下方自訂福利可留空）",
    lbl_extract_code: "提取碼 / 存取密碼（選填）",
    lbl_tier_note: "給該方案會員的備註 / 解壓密碼（選填）",
    perks_toggle_title: "🎁 自訂專屬福利區（高階方案附加福利 / 多網盤分流 / 私密群組口令 — 點擊展開）",
    perks_configured_badge: "已設定附加福利",
    btn_add_extra_link: "＋ 新增額外福利連結 / 備用網盤",
    ph_extra_label: "福利名稱（如：Mega分流 / VIP群 / PSD原檔）",
    ph_extra_code: "提取碼/邀請碼（選填）",
    lbl_custom_title: "自訂福利欄標題（選填）",
    ph_custom_title: "例如：🎁 Advanced 高階方案專屬福利 & 私密群通道",
    lbl_custom_content: "自訂福利內容說明（支援多行排版，填入網址會自動變為可點擊連結）",
    ph_custom_content: "可自由填寫此方案專屬的任何其他福利：\n• VIP 私密群組 / Discord 邀請連結與通關密語\n• 本月高階方案專屬點單 / 投票表單\n• 原檔解壓密碼、兌換碼或特別說明...",
    sec_gate_title: "🛡️ 全域門禁與黑名單設定",
    sec_gate_sub: "遭封鎖的 Patreon 數字 UID 將無法領取任何連結（多個 UID 請以半形逗號分隔）。",
    lbl_blocked_uids: "封鎖 Patreon UID 黑名單（逗號分隔）",
    lbl_allow_trial: "允許 7 天免費試用期（Free Trial）用戶領取連結（預設建議關閉防白嫖）",
    sec_logs_title: "📋 即時存取攔截監控 & 90 天純英文發放存證庫",
    sec_logs_sub:
      "【最近 100 筆即時動態】同時顯示成功發放與攔截紀錄（含連登與機器人統計，滿 100 筆自動捲動）；【90 天純英文發放存證】獨立保存已成功發貨的純英文憑證（不被攔截紀錄覆蓋），專供提交 Patreon 英文客服舉證。⚠️ 嚴禁公開張貼訂戶信箱或 IP。",
    tab_recent100: "📡 最近 100 筆領鏈與攔截動態",
    tab_proof90d: "🏛️ 已成功發放英文存證庫 (保留90天)",
    stat_recent100: "最近 100 筆動態 (發放 / 攔截)",
    stat_total: "90天英文發貨存證數",
    stat_burst: "高頻連登 / 疑似機器人",
    stat_multi_ip: "多 IP / 跨國共用預警",
    status_ok: "✅ 已發放",
    status_deny: "⛔ 已攔截",
    search_placeholder: "依 UID / 信箱 / 名稱 / 作品篩選...",
    btn_export_csv: "📥 匯出全量英文 CSV 證據表",
    btn_clear_logs: "清空紀錄",
    col_time_feed: "時間 (UTC)",
    col_status: "狀態",
    col_detail: "解鎖方案 / 攔截原因 (EN)",
    col_ip_single: "來源 IP",
    col_time: "Last / First UTC",
    col_item: "Item",
    col_user: "Patreon User (UID & Email)",
    col_burst: "連登統計 & 機器人偵測",
    col_tier: "Delivered Tier & URL",
    col_ips: "IP History (Country)",
    col_actions: "Actions",
    btn_copy_proof: "Copy EN Proof",
    btn_ban: "封鎖 UID",
    btn_unban: "解除封鎖",
    no_recent_logs: "最近 100 筆動態尚無紀錄（有人嘗試領鏈或遭攔截時會立即顯示於此）。",
    no_logs: "90天存證庫尚無訂戶領取紀錄（創作者本人預覽已自動排除，正式付費會員領鏈後將自動保存 90 天純英文憑證）。",
    toast_saved: "✅ 儲存成功！所有新連結已即時生效",
    toast_copied: "✅ 已複製到剪貼簿",
    prompt_slug: "請輸入新作品的英文/數字短代碼（例如 tangtang-v4）：",
    confirm_del_item: "確定要刪除作品連結 [{key}] 嗎？",
    confirm_clear_recent: "確定要清空「最近 100 筆即時與攔截動態」嗎？（第二個分頁的 90 天純英文發放存證不會被刪除）",
    confirm_clear_logs: "確定要清空「90 天純英文發放存證庫」嗎？（清空前建議先匯出 CSV 備份）",
  },
  ja: {
    login_badge: "CREATOR ADMIN",
    login_title: "クリエイター配布リンク管理画面",
    login_desc: "Patreon クリエイターご本人のアカウントでログインしてください（パスワード設定不要・オーナー以外は自動拒否されます）。",
    login_btn: "クリエイター Patreon でログイン",
    back_front: "支援者向けページへ戻る",
    not_owner_title: "管理者権限がありません",
    not_owner_desc: "管理画面は Patreon キャンペーンのオーナー本人のみアクセス可能です。",
    nav_title: "配布リンク管理画面",
    creator_pill: "クリエイター",
    btn_save_all: "💾 設定をすべて保存",
    btn_sync_tiers: "🔄 プラン同期",
    btn_preview_front: "👀 ページ確認",
    btn_logout: "ログアウト",
    sec_r2_title: "🗄️ Cloudflare R2 容量・フォルダ & MOD ライブラリ管理",
    sec_r2_sub: "10.00 GB 無料容量 + 通信料 $0！プラン別にフォルダ（例：Basic / VIP）を作成して一度プランに紐付ければ、以後フォルダに新しい MOD をアップロードするだけで自動的に配布対象になります！",
    r2_used_label: "使用済み容量",
    r2_free_label: "無料残り容量 (10.00 GB 中)",
    r2_count_label: "保存済み MOD 総数",
    r2_est_label: "80MB換算の残り目安",
    r2_tab_all: "🗂️ 全ファイル",
    r2_tab_root: "📂 ルート(未分類)",
    r2_btn_new_folder: "＋ 新規フォルダ作成",
    r2_btn_del_folder: "🗑️ フォルダ [{folder}] を削除",
    r2_prompt_folder: "新しいフォルダ名を入力してください（例: Basic, VIP）：",
    r2_confirm_del_folder_empty: "空のフォルダ [{folder}] を削除しますか？",
    r2_confirm_del_folder_files: "⚠️ フォルダ [{folder}] には {count} 個の MOD が入っています！中身ごと完全に削除しますか？",
    r2_upload_target: "📂 アップロード先フォルダ：{target}",
    r2_target_root: "ルート（未分類 — 上のフォルダタブを選ぶとそのフォルダへ直接入ります）",
    r2_drop_title: "📤 MOD アーカイブ（.zip / .7z / .rar）をここにドロップ、またはクリックして選択",
    r2_drop_sub: "複数一括アップロード対応 · 15MB 自動分割 · 支援者はパスワード不要で高速 DL",
    r2_btn_refresh: "🔄 容量・一覧を更新",
    r2_btn_cancel_up: "キャンセル",
    r2_uploading: "{name} をアップロード中 ({pct}% · {done} / {total})...",
    r2_upload_done: "✅ {name} のアップロード完了！",
    r2_filter_ph: "🔍 MOD ファイル名で絞り込み...",
    r2_col_name: "MOD ファイル名",
    r2_col_folder: "フォルダ",
    r2_col_size: "サイズ",
    r2_col_date: "アップロード日時 (UTC)",
    r2_col_bound: "割当先プラン",
    r2_col_act: "操作",
    r2_unbound: "未割当",
    r2_move_ph: "📂 移動先...",
    r2_move_root: "📂 ルートへ戻す",
    r2_moved_toast: "✅ {dest} へ移動しました",
    r2_btn_test_dl: "テストDL",
    r2_btn_del: "削除",
    r2_no_files: "このフォルダにはまだ MOD がありません。上の枠にドロップしてアップロードしてください。",
    r2_confirm_del: "R2 から [{key}] を完全に削除して容量を空けますか？{boundWarn}",
    r2_bound_warn: "\n\n⚠️ 警告：このファイルは現在【{where}】で配布中です！",
    lbl_r2_tier_files: "🗄️ このプランで配布する R2 フォルダ / 個別ファイル（フォルダごとの紐付けが圧倒的に楽でおすすめ！）：",
    r2_select_placeholder: "＋ R2 フォルダ全体（推奨）または個別 MOD を選択...",
    r2_opt_group_folders: "📁 フォルダ全体を紐付け（推奨：今後の新規アップロード分も自動反映）",
    r2_opt_group_files: "📦 個別ファイルを紐付け",
    r2_chip_folder_prefix: "📁 フォルダ全体：",
    r2_folder_count_suffix: "（現在 {count} 件・自動同期）",
    lbl_drive_url_r2: "外部クラウド予備 URL（任意 — 上の R2 を使う場合は空欄でOK）",
    lbl_dl_ttl: "R2 ダウンロードリンク有効時間（分）",
    lbl_bind_ip: "R2 リンクを認証時の IP アドレスに固定する（共有リンクを即座に 403 ブロック・推奨）",
    sec_items_title: "📦 配布クラウド URL・特典アイテム管理",
    sec_items_sub: "URL やパスコードを変更したら「設定をすべて保存」を押すと即座に反映されます。default は標準窓口、個別投稿用の専用リンクも追加可能です。",
    btn_add_item: "＋ 個別作品リンクを追加",
    post_link_label: "Patreon 投稿掲載用 URL：",
    direct_link_label: "直ジャンプ認証 URL：",
    btn_copy_page: "案内ページ URL コピー",
    btn_copy_direct: "直認証 URL コピー",
    btn_del_item: "この作品を削除",
    lbl_page_title: "ページタイトル（支援者に表示）",
    lbl_page_sub: "サブタイトル・説明文（任意）",
    lbl_item_enabled: "配布受付中（チェックを外すと一時停止）",
    lbl_allow_tier: "対象プラン：",
    lbl_drive_url: "メイン配布 URL（任意・下のカスタム特典のみでも可）",
    lbl_extract_code: "パスコード / 合言葉（任意）",
    lbl_tier_note: "解凍パスワード・支援者向けメモ（任意）",
    perks_toggle_title: "🎁 カスタム追加特典エリア（上位プラン特典・ミラードライブ・限定Discord案内 — クリックで展開）",
    perks_configured_badge: "追加特典あり",
    btn_add_extra_link: "＋ 追加リンク / ミラードライブを追加",
    ph_extra_label: "項目名（例：VIP Discord / ミラーURL / PSD原寸）",
    ph_extra_code: "合言葉 / 招待コード（任意）",
    lbl_custom_title: "カスタム特典枠のタイトル（任意）",
    ph_custom_title: "例：🎁 上位プラン限定特典 & 限定サーバー案内",
    lbl_custom_content: "カスタム特典テキスト案内（複数行対応・URLは自動的にクリック可能になります）",
    ph_custom_content: "このプラン限定の特典内容を自由に記入できます：\n• 限定 Discord / コミュニティ招待リンクと合言葉\n• リクエスト・投票フォーム URL\n• PSD パスワードやシリアルコードなど...",
    sec_gate_title: "🛡️ グローバル制限 & UID ブロックリスト",
    sec_gate_sub: "ブロックした Patreon 数値 UID は全リンクの取得が拒否されます（カンマ区切り）。",
    lbl_blocked_uids: "ブロックする Patreon UID（カンマ区切り）",
    lbl_allow_trial: "7日間無料トライアル中のユーザーにも配布を許可する（タダ乗り防止のためオフ推奨）",
    sec_logs_title: "📋 リアルタイムアクセス監視 & 90日間英語配布証跡ストア",
    sec_logs_sub:
      "【直近 100 件ライブ履歴】は配布成功とブロック記録の両方を連登・Bot 判定付きで表示（100件で自動ローテーション）。【90日間英語配布証跡】は配布成功分のみを英語形式で独立保護し、Patreon サポートへの異議申し立てにそのまま提出できます。⚠️ メールや IP の SNS 公開は厳禁です。",
    tab_recent100: "📡 直近 100 件アクセス＆ブロック履歴",
    tab_proof90d: "🏛️ 配布成功・英語証跡ストア (90日保存)",
    stat_recent100: "直近 100 件 (成功 / ブロック)",
    stat_total: "90日間英語証跡数",
    stat_burst: "連続ログイン / Bot 警告",
    stat_multi_ip: "複数 IP / 共有疑い",
    status_ok: "✅ 配布済",
    status_deny: "⛔ 拒否",
    search_placeholder: "UID / メール / 名前 / アイテムで検索...",
    btn_export_csv: "📥 英語 CSV 証跡出力",
    btn_clear_logs: "履歴消去",
    col_time_feed: "日時 (UTC)",
    col_status: "状態",
    col_detail: "解放プラン / 拒否理由 (EN)",
    col_ip_single: "接続元 IP",
    col_time: "Last / First UTC",
    col_item: "Item",
    col_user: "Patreon User (UID & Email)",
    col_burst: "連続ログイン & Bot 判定",
    col_tier: "Delivered Tier & URL",
    col_ips: "IP History (Country)",
    col_actions: "Actions",
    btn_copy_proof: "Copy EN Proof",
    btn_ban: "UID ブロック",
    btn_unban: "解除",
    no_recent_logs: "直近 100 件のアクセス・ブロック履歴はまだありません。",
    no_logs: "90日間証跡ストアに支援者の受取履歴はまだありません（クリエイター本人のプレビューは自動的に除外されます）。",
    toast_saved: "✅ 保存完了！新しい配布リンクが即座に反映されました",
    toast_copied: "✅ クリップボードにコピーしました",
    prompt_slug: "新しい作品アイテムの短い英数字 ID を入力してください（例: tangtang-v4）：",
    confirm_del_item: "作品リンク [{key}] を削除しますか？",
    confirm_clear_recent: "「直近 100 件ライブ履歴」のみを消去しますか？（90日間英語配布証跡タブのデータは保護されます）",
    confirm_clear_logs: "「90日間英語配布証跡ストア」をすべて消去しますか？（必要に応じて先に CSV 出力してください）",
  },
  ko: {
    login_badge: "CREATOR ADMIN",
    login_title: "크리에이터 배포 링크 관리 콘솔",
    login_desc: "Patreon 크리에이터 본인 계정으로 간편 로그인하세요(별도 비밀번호 불필요, 채널 소유자 외 접근 자동 차단).",
    login_btn: "크리에이터 Patreon 계정으로 로그인",
    back_front: "후원자 인증 페이지로 이동",
    not_owner_title: "관리자 권한 없음",
    not_owner_desc: "관리 콘솔은 Patreon 채널 소유자 본인만 접근할 수 있습니다.",
    nav_title: "배포 링크 관리 콘솔",
    creator_pill: "크리에이터",
    btn_save_all: "💾 모든 설정 저장",
    btn_sync_tiers: "🔄 등급 동기화",
    btn_preview_front: "👀 포털 미리보기",
    btn_logout: "로그아웃",
    sec_r2_title: "🗄️ Cloudflare R2 스토리지, 폴더 및 MOD 통합 관리",
    sec_r2_sub: "무료 10.00 GB 용량 + 트래픽 요금 $0! 등급별 폴더(예: 일반 / 고급)를 만들어 등급에 한 번만 연결해 두면, 이후 폴더에 새 MOD를 올릴 때마다 자동으로 후원자에게 반영됩니다!",
    r2_used_label: "사용 중인 용량",
    r2_free_label: "무료 남은 용량 (총 10.00 GB)",
    r2_count_label: "저장된 MOD 총수",
    r2_est_label: "80MB 기준 추가 저장 가능",
    r2_tab_all: "🗂️ 전체 파일",
    r2_tab_root: "📂 루트(미분류)",
    r2_btn_new_folder: "＋ 새 폴더 만들기",
    r2_btn_del_folder: "🗑️ 현재 폴더 삭제 [{folder}]",
    r2_prompt_folder: "새 폴더 이름을 입력하세요 (예: Basic, VIP):",
    r2_confirm_del_folder_empty: "빈 폴더 [{folder}] 항목을 삭제하시겠습니까?",
    r2_confirm_del_folder_files: "⚠️ [{folder}] 폴더 안에 {count}개의 MOD 파일이 있습니다! 폴더와 내부 파일을 모두 영구 삭제하시겠습니까?",
    r2_upload_target: "📂 현재 업로드 대상 폴더: {target}",
    r2_target_root: "루트 (미분류 — 위 폴더 탭을 클릭하면 해당 폴더로 바로 업로드됩니다!)",
    r2_drop_title: "📤 MOD 압축파일(.zip / .7z / .rar)을 여기에 드래그하거나 클릭하여 선택",
    r2_drop_sub: "다중 일괄 업로드 지원 · 15MB 자동 분할 · 비밀번호 없이 즉시 고속 다운로드",
    r2_btn_refresh: "🔄 용량 새로고침",
    r2_btn_cancel_up: "업로드 취소",
    r2_uploading: "{name} 업로드 중 ({pct}% · {done} / {total})...",
    r2_upload_done: "✅ {name} 업로드 완료!",
    r2_filter_ph: "🔍 목록에서 MOD 파일명 검색...",
    r2_col_name: "MOD 파일명",
    r2_col_folder: "폴더",
    r2_col_size: "크기",
    r2_col_date: "업로드 시간 (UTC)",
    r2_col_bound: "적용 중인 등급",
    r2_col_act: "작업",
    r2_unbound: "미연결",
    r2_move_ph: "📂 폴더 이동...",
    r2_move_root: "📂 루트로 이동",
    r2_moved_toast: "✅ {dest}(으)로 이동됨",
    r2_btn_test_dl: "테스트 DL",
    r2_btn_del: "삭제",
    r2_no_files: "이 위치에 아직 MOD 파일이 없습니다. 위에서 폴더를 선택하고 압축파일을 드래그해 보세요!",
    r2_confirm_del: "R2에서 [{key}] 파일을 영구 삭제하여 용량을 확보하시겠습니까?{boundWarn}",
    r2_bound_warn: "\n\n⚠️ 주의: 이 파일은 현재 [{where}] 등급을 통해 배포 중입니다!",
    lbl_r2_tier_files: "🗄️ 이 등급에 배포할 R2 폴더 / 개별 파일 (폴더째로 연결하면 새 MOD 업로드 시 자동 반영됩니다!):",
    r2_select_placeholder: "＋ R2 폴더 전체(추천) 또는 개별 MOD 파일 선택...",
    r2_opt_group_folders: "📁 폴더 전체 연결 (추천: 폴더 내 기존 및 신규 업로드 MOD 자동 포함)",
    r2_opt_group_files: "📦 개별 파일 연결",
    r2_chip_folder_prefix: "📁 폴더 전체: ",
    r2_folder_count_suffix: " (현재 {count}개 파일 · 자동 동기화)",
    lbl_drive_url_r2: "외부 보조 클라우드 URL (선택 — 위 R2 폴더/파일을 선택했다면 비워두셔도 됩니다)",
    lbl_dl_ttl: "R2 전용 다운로드 링크 유효 시간 (분)",
    lbl_bind_ip: "R2 다운로드 링크를 인증 당시 본인 IP에 고정 (채팅방 공유 시 타인 접속 403 즉시 차단 · 권장)",
    sec_items_title: "📦 클라우드 드라이브 링크 및 작품 관리",
    sec_items_sub: "URL이나 비밀번호 수정 후 '모든 설정 저장'을 누르면 즉시 반영됩니다. default는 기본 입구이며 개별 게시물용 전용 링크도 추가할 수 있습니다.",
    btn_add_item: "＋ 새 작품 링크 추가",
    post_link_label: "Patreon 게시물 첨부 링크:",
    direct_link_label: "직접 인증 리다이렉트:",
    btn_copy_page: "안내 링크 복사",
    btn_copy_direct: "직접 링크 복사",
    btn_del_item: "작품 삭제",
    lbl_page_title: "페이지 제목 (후원자에게 표시)",
    lbl_page_sub: "부제목 / 설명 (선택)",
    lbl_item_enabled: "수령 활성화 (체크 해제 시 일시 중지)",
    lbl_allow_tier: "허용 등급:",
    lbl_drive_url: "기본 클라우드 URL (선택 — 아래 커스텀 혜택만 사용할 경우 비워도 됨)",
    lbl_extract_code: "추출 코드 / 접근 암호 (선택)",
    lbl_tier_note: "압축 해제 암호 / 후원자 안내 메모 (선택)",
    perks_toggle_title: "🎁 커스텀 추가 혜택 영역 (상위 등급 전용 혜택 / 보조 링크 / 비공개 서버 안내 — 클릭하여 펼치기)",
    perks_configured_badge: "추가 혜택 설정됨",
    btn_add_extra_link: "＋ 추가 혜택 링크 / 보조 드라이브 추가",
    ph_extra_label: "항목명 (예: VIP 디스코드 / 보조 드라이브 / PSD 원본)",
    ph_extra_code: "코드 / 초대장 (선택)",
    lbl_custom_title: "커스텀 혜택 상자 제목 (선택)",
    ph_custom_title: "예: 🎁 상위 등급 전용 혜택 & 비공개 서버 안내",
    lbl_custom_content: "커스텀 혜택 안내문 (여러 줄 입력 가능, URL 입력 시 자동 링크 변환)",
    ph_custom_content: "이 등급 전용 추가 혜택을 자유롭게 작성하세요:\n• VIP 전용 디스코드 / 커뮤니티 초대 링크 및 암호\n• 이달의 리퀘스트 / 투표 폼 주소\n• 원본 PSD 암호 또는 교환 코드 등...",
    sec_gate_title: "🛡️ 글로벌 차단 및 UID 블랙리스트",
    sec_gate_sub: "차단된 Patreon 숫자 UID는 모든 링크 수령이 거부됩니다(쉼표로 구분).",
    lbl_blocked_uids: "차단할 Patreon UID 목록 (쉼표 구분)",
    lbl_allow_trial: "7일 무료 체험(Free Trial) 사용자에게도 링크 허용 (먹튀 방지를 위해 해제 권장)",
    sec_logs_title: "📋 실시간 접근/차단 모니터 & 90일 영문 지급 증빙 보관함",
    sec_logs_sub:
      "[최근 100건 실시간 기록]은 지급 성공과 차단 내역을 모두 연속 로그인·봇 감지와 함께 표시합니다(100건 자동 순환). [90일 영문 지급 증빙]은 성공 내역만 영문으로 별도 보존하여 Patreon 고객센터 분쟁 증빙용으로 보호합니다. ⚠️ 후원자 이메일·IP 외부 공개 금지.",
    tab_recent100: "📡 최근 100건 수령 및 차단 실시간 기록",
    tab_proof90d: "🏛️ 지급 완료 영문 증빙 보관함 (90일 보관)",
    stat_recent100: "최근 100건 (지급 / 차단)",
    stat_total: "90일 영문 증빙 건수",
    stat_burst: "연속 로그인 / 봇 의심",
    stat_multi_ip: "다중 IP / 계정 공유 의심",
    status_ok: "✅ 지급됨",
    status_deny: "⛔ 차단됨",
    search_placeholder: "UID / 이메일 / 이름 / 작품 검색...",
    btn_export_csv: "📥 영문 CSV 증빙 내보내기",
    btn_clear_logs: "기록 비우기",
    col_time_feed: "시간 (UTC)",
    col_status: "상태",
    col_detail: "해제 등급 / 차단 사유 (EN)",
    col_ip_single: "접속 IP",
    col_time: "Last / First UTC",
    col_item: "Item",
    col_user: "Patreon User (UID & Email)",
    col_burst: "연속 로그인 & 봇 감지",
    col_tier: "Delivered Tier & URL",
    col_ips: "IP History (Country)",
    col_actions: "Actions",
    btn_copy_proof: "Copy EN Proof",
    btn_ban: "UID 차단",
    btn_unban: "차단 해제",
    no_recent_logs: "최근 100건 실시간 수령/차단 기록이 아직 없습니다.",
    no_logs: "90일 증빙 보관함에 후원자 수령 기록이 아직 없습니다(크리에이터 본인의 미리보기는 자동 제외됩니다).",
    toast_saved: "✅ 저장 완료! 변경된 클라우드 링크가 즉시 적용되었습니다.",
    toast_copied: "✅ 클립보드에 복사되었습니다",
    prompt_slug: "새 작품의 짧은 영문/숫자 식별자를 입력하세요(예: tangtang-v4):",
    confirm_del_item: "작품 링크 [{key}] 항목을 삭제하시겠습니까?",
    confirm_clear_recent: "'최근 100건 실시간 기록'만 비우시겠습니까? (90일 영문 지급 증빙 보관함은 삭제되지 않습니다)",
    confirm_clear_logs: "'90일 영문 지급 증빙 보관함'을 모두 삭제하시겠습니까? (필요시 먼저 CSV로 내보내세요)",
  },
};

function detectLang(request, cookieLang) {
  const url = new URL(request.url);
  const q = url.searchParams.get("lang");
  const validCodes = new Set(SUPPORTED_LANGS.map((l) => l.code));
  if (q && validCodes.has(q)) return q;
  if (cookieLang && validCodes.has(cookieLang)) return cookieLang;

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
const NEW_BADGE_WINDOW_MS = 7 * 24 * 60 * 60 * 1000; // Files uploaded within 7 days get NEW badge // 实时动态与后台单页展示上限 100 条（CSV 可导出全量 90 天成功存证）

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

async function loadGateConfig(env) {
  if (env.GATE_KV) {
    const saved = await env.GATE_KV.get(KV_CONFIG_KEY, "json");
    if (saved && saved.items && typeof saved.items === "object") {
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
    dlTtlMinutes: DEFAULT_DL_TTL_MINUTES,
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
    const st = perUid.get(item.userId) || { count: 0, tsList: [], minGap: null, ips: new Set() };
    if (st.tsList.length > 0) {
      const gap = Math.max(0, Math.round((tMs - st.tsList[st.tsList.length - 1]) / 1000));
      st.minGap = st.minGap === null ? gap : Math.min(st.minGap, gap);
    }
    st.count += 1;
    st.tsList = st.tsList.filter((prevTs) => tMs - prevTs <= BURST_WINDOW_MS);
    st.tsList.push(tMs);
    st.ips.add(item.ipTag);
    perUid.set(item.userId, st);

    if (item.uidHits === null) item.uidHits = st.count;
    if (item.burst10m === null) item.burst10m = st.tsList.length;
    if (item.minGapSec === null) item.minGapSec = st.minGap;
    if (!item.riskFlags) {
      const countries = new Set(
        Array.from(st.ips)
          .map((s) => (s.match(/\(([A-Z]+)\)$/) || [])[1])
          .filter(Boolean),
      );
      const flags = [];
      if (item.burst10m >= 4) flags.push(`RAPID_BURST_10M(${item.burst10m})`);
      if (item.minGapSec !== null && item.minGapSec <= 15) flags.push(`BOT_INTERVAL(${item.minGapSec}s)`);
      if (st.ips.size >= 3) flags.push(`MULTI_IP(${st.ips.size})`);
      if (countries.size >= 2) flags.push(`MULTI_COUNTRY(${Array.from(countries).join("/")})`);
      if (item.isCreatorSelf) flags.push("CREATOR_PREVIEW");
      item.riskFlags = flags;
    }
  }

  return chronological.reverse();
}

// 记录最近 100 条实时领链与拦截动态（同时覆盖 DELIVERED 和 BLOCKED，满 100 条自动滚动淘汰）
async function recordRecentFeedEvent(env, info) {
  if (!env.GATE_KV) return;
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  try {
    const raw = (await env.GATE_KV.get(KV_RECENT_FEED_KEY, "json")) || [];
    const list = normalizeRecentFeedList(raw, info.creatorUid || "");
    const sameUid = list.filter((x) => String(x.userId) === String(info.userId));

    const uidHits = sameUid.length + 1;
    let minGapSec = sameUid.length > 0 && typeof sameUid[0].minGapSec === "number" ? sameUid[0].minGapSec : null;
    if (sameUid.length > 0) {
      const prevMs = Date.parse(sameUid[0].at);
      if (Number.isFinite(prevMs)) {
        const gap = Math.max(0, Math.round((nowMs - prevMs) / 1000));
        minGapSec = minGapSec === null ? gap : Math.min(minGapSec, gap);
      }
    }

    const burst10m =
      sameUid.filter((x) => {
        const t = Date.parse(x.at);
        return Number.isFinite(t) && nowMs - t <= BURST_WINDOW_MS;
      }).length + 1;

    const ipSet = new Set(sameUid.map((x) => x.ipTag).filter(Boolean));
    ipSet.add(info.ipTag);
    const countries = new Set(
      Array.from(ipSet)
        .map((s) => (s.match(/\(([A-Z]+)\)$/) || [])[1])
        .filter(Boolean),
    );

    const riskFlags = [];
    if (burst10m >= 4) riskFlags.push(`RAPID_BURST_10M(${burst10m})`);
    if (minGapSec !== null && minGapSec <= 15) riskFlags.push(`BOT_INTERVAL(${minGapSec}s)`);
    if (ipSet.size >= 3) riskFlags.push(`MULTI_IP(${ipSet.size})`);
    if (countries.size >= 2) riskFlags.push(`MULTI_COUNTRY(${Array.from(countries).join("/")})`);
    if (info.isCreatorSelf) riskFlags.push("CREATOR_PREVIEW");

    const entry = {
      status: info.status === "DELIVERED" ? "DELIVERED" : "BLOCKED",
      at: nowIso,
      item: String(info.itemKey || "default"),
      userId: String(info.userId || ""),
      userName: String(info.userName || ""),
      userEmail: String(info.userEmail || ""),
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

      // Start the REAL GET download IMMEDIATELY at t=0s in a hidden iframe so zero time is wasted!
      const dlFrame = document.createElement("iframe");
      dlFrame.style.display = "none";
      dlFrame.onload = () => {
        try {
          if (dlFrame.contentDocument && dlFrame.contentDocument.getElementById("uiBadge")) {
            if (activeDlTimer) { clearInterval(activeDlTimer); activeDlTimer = null; }
            window.location.assign(url);
          }
        } catch {}
      };
      dlFrame.src = url;
      document.body.appendChild(dlFrame);
      setTimeout(() => { try { dlFrame.remove(); } catch {} }, 120000);

      const banner = document.getElementById("dlPrepBanner");
      const bannerTxt = document.getElementById("dlPrepTxt");
      const bannerFill = document.getElementById("dlPrepFill");
      if (banner) banner.style.display = "block";
      if (activeDlTimer) clearInterval(activeDlTimer);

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
        const tiersHtml = (s.tiers && s.tiers.length)
          ? s.tiers.map(x => \`<li>\${esc(x)}</li>\`).join("")
          : \`<li>\${esc(t.no_tiers)}</li>\`;
        box.innerHTML = \`
          <h1>\${esc(s.customTitle)}</h1>
          \${s.customSubtitle ? \`<p>\${esc(s.customSubtitle)}</p>\` : ""}
          <div class="reward-box">
            <div class="reward-title">\${esc(t.eligible_tiers)}</div>
            <ul style="margin:6px 0 0 18px;padding:0;color:#cbd5e1;font-size:14px;line-height:1.7">\${tiersHtml}</ul>
          </div>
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
      document.cookie = "gate_lang=" + encodeURIComponent(code) + "; Path=/; SameSite=Lax; Max-Age=31536000";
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
      document.cookie = "gate_lang=" + encodeURIComponent(c) + "; Path=/; SameSite=Lax; Max-Age=31536000";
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
      display: flex; align-items: flex-start; justify-content: space-between; flex-wrap: wrap; gap: 12px;
      margin-bottom: 16px; padding-bottom: 14px; border-bottom: 1px solid #1e293b;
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
        <button type="button" class="btn ghost" id="btnRefreshR2" onclick="refreshR2List()"></button>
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
      <div class="row">
        <div>
          <label id="lblBlockedUids"></label>
          <input type="text" id="blockedInput" placeholder="12345678, 87654321">
        </div>
        <div style="display:flex;align-items:flex-end;padding-bottom:6px">
          <label style="display:flex;align-items:center;gap:8px;cursor:pointer;color:#e2e8f0;margin:0">
            <input type="checkbox" id="allowTrialCheckbox" style="width:18px;height:18px">
            <span id="lblAllowTrial"></span>
          </label>
        </div>
      </div>
      <div class="row" style="margin-top:12px">
        <div>
          <label id="lblDlTtl"></label>
          <input type="number" id="dlTtlInput" min="3" max="1440" value="15">
        </div>
        <div style="display:flex;align-items:flex-end;padding-bottom:6px">
          <label style="display:flex;align-items:center;gap:8px;cursor:pointer;color:#4ade80;margin:0">
            <input type="checkbox" id="bindIpCheckbox" style="width:18px;height:18px" checked>
            <span id="lblBindIp"></span>
          </label>
        </div>
      </div>
      <div style="margin-top:14px">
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
      document.cookie = "gate_lang=" + encodeURIComponent(code) + "; Path=/; SameSite=Lax; Max-Age=31536000";
      applyStaticLabels();
      renderR2Section();
      renderItems();
      renderStats();
      renderLogs();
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
      document.getElementById("secR2Sub").textContent = t.sec_r2_sub;
      document.getElementById("btnRefreshR2").textContent = t.r2_btn_refresh;
      document.getElementById("r2DropTitle").textContent = t.r2_drop_title;
      document.getElementById("r2DropSub").textContent = t.r2_drop_sub;
      document.getElementById("r2AdminSearch").placeholder = t.r2_filter_ph;
      document.getElementById("btnCancelUpload").textContent = t.r2_btn_cancel_up;
      document.getElementById("lblDlTtl").textContent = t.lbl_dl_ttl;
      document.getElementById("lblBindIp").textContent = t.lbl_bind_ip;
      document.getElementById("secItemsTitle").textContent = t.sec_items_title;
      document.getElementById("secItemsSub").textContent = t.sec_items_sub;
      document.getElementById("btnAddItem").textContent = t.btn_add_item;
      document.getElementById("secGateTitle").textContent = t.sec_gate_title;
      document.getElementById("secGateSub").textContent = t.sec_gate_sub;
      document.getElementById("lblBlockedUids").textContent = t.lbl_blocked_uids;
      document.getElementById("lblAllowTrial").textContent = t.lbl_allow_trial;
      document.getElementById("secLogsTitle").textContent = t.sec_logs_title;
      document.getElementById("secLogsSub").textContent = t.sec_logs_sub;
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
      const rem = Math.max(0, quota - used);
      const pct = Math.min(100, (used / quota) * 100);
      const estModsLeft = Math.floor(rem / (80 * 1000 * 1000));
      const allFiles = r2State.files || [];
      const folders = getAllKnownFolders();

      if (activeR2Folder !== "__ALL__" && activeR2Folder !== "__ROOT__" && !folders.includes(activeR2Folder)) {
        activeR2Folder = "__ALL__";
      }

      document.getElementById("r2QuotaStats").innerHTML = \`
        <div class="stat-card">
          <div class="stat-num">\${fmtBytes(used)} <span style="font-size:13px;color:#94a3b8;font-weight:500">(\${pct.toFixed(1)}%)</span></div>
          <div class="stat-lbl">\${esc(t.r2_used_label)}</div>
        </div>
        <div class="stat-card">
          <div class="stat-num \${pct >= 90 ? 'alert' : pct >= 75 ? 'warn' : ''}" style="\${pct < 75 ? 'color:#4ade80' : ''}">\${fmtBytes(rem)}</div>
          <div class="stat-lbl">\${esc(t.r2_free_label)}</div>
        </div>
        <div class="stat-card">
          <div class="stat-num">\${allFiles.length}</div>
          <div class="stat-lbl">\${esc(t.r2_count_label)}</div>
        </div>
        <div class="stat-card">
          <div class="stat-num" style="color:#38bdf8">~\${estModsLeft}</div>
          <div class="stat-lbl">\${esc(t.r2_est_label)}</div>
        </div>
      \`;

      const bar = document.getElementById("r2QuotaBar");
      bar.style.width = pct.toFixed(2) + "%";
      bar.classList.toggle("warn", pct >= 80);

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
      if ((r2State.usedBytes || 0) + totalBatchBytes > 9850000000) {
        alert(STATE.lang === "zh"
          ? "⛔ 免费额度保护拉闸 (9.85 GB Kill Switch)：本次上传后网盘将接近 10.00 GB 免费上限，系统已自动拦截以确保 0 账单！请先删除部分旧版 MOD 再上传。"
          : "⛔ Free-Tier Kill Switch (9.85 GB): Uploading these files would approach the 10.00 GB Cloudflare R2 free limit. Upload blocked to guarantee $0 billing — please delete older MODs first.");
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
      cfg.blockedUserIds = document.getElementById("blockedInput").value
        .split(",").map(s => s.trim()).filter(Boolean);
      cfg.allowFreeTrial = document.getElementById("allowTrialCheckbox").checked;
      cfg.dlTtlMinutes = Math.min(1440, Math.max(3, Number(document.getElementById("dlTtlInput").value || 15)));
      cfg.bindDlToIp = document.getElementById("bindIpCheckbox").checked;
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
          blockedUserIds: cfg.blockedUserIds,
          allowFreeTrial: cfg.allowFreeTrial,
          dlTtlMinutes: cfg.dlTtlMinutes,
          bindDlToIp: cfg.bindDlToIp,
        }),
      });
      const res = await resp.json().catch(() => ({}));
      if (resp.ok && res.ok) { renderR2Section(); showToast(T().toast_saved); }
      else showToast("Error: " + (res.error || resp.status), true);
    }

    async function toggleBlockUser(uid) {
      syncDomToState();
      const set = new Set(cfg.blockedUserIds || []);
      if (set.has(uid)) set.delete(uid);
      else set.add(uid);
      document.getElementById("blockedInput").value = Array.from(set).join(", ");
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
                      <div style="color:#94a3b8;font-size:12px">\${esc(f.userEmail || "-")}</div>
                    </td>
                    <td>
                      <div style="margin-bottom:4px">
                        <strong>Hits: \${esc(f.uidHits || 1)}x</strong>
                        <span style="color:#94a3b8"> (10m: \${esc(f.burst10m || 1)}x\${esc(minGapTxt)})</span>
                      </div>
                      <div>\${flagsHtml}</div>
                    </td>
                    <td style="max-width:250px;word-break:break-word">
                      <div style="color:\${isOk ? '#4ade80' : '#fca5a5'};font-weight:600">\${esc(f.detailEn)}</div>
                      \${f.deliveredUrl ? \`<div style="color:#64748b;font-size:11.5px">\${esc(f.deliveredUrl)}</div>\` : ""}
                    </td>
                    <td style="color:#94a3b8;font-size:12px;white-space:nowrap">\${esc(f.ipTag)}</td>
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
                    <div style="color:#94a3b8;font-size:12px">\${esc(l.patreon_email || "-")}</div>
                  </td>
                  <td>
                    <div style="margin-bottom:4px">
                      <strong>Total: \${esc(l.access_count)}x</strong>
                      <span style="color:#94a3b8"> (10m Peak: \${esc(l.max_burst_10m || 1)}x\${esc(minIntTxt)})</span>
                    </div>
                    <div>\${flagsHtml}</div>
                  </td>
                  <td style="max-width:240px;word-break:break-all">
                    <div style="color:#4ade80;font-weight:600">\${esc(l.unlocked_tiers)}</div>
                    <div style="color:#64748b;font-size:11.5px">\${esc(l.delivered_url)}</div>
                  </td>
                  <td style="color:#94a3b8;font-size:12px">\${(l.ip_history || []).map(esc).join("<br>")}</td>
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

    document.getElementById("blockedInput").value = (cfg.blockedUserIds || []).join(", ");
    document.getElementById("allowTrialCheckbox").checked = Boolean(cfg.allowFreeTrial);
    document.getElementById("dlTtlInput").value = Number(cfg.dlTtlMinutes || 15);
    document.getElementById("bindIpCheckbox").checked = cfg.bindDlToIp !== false;
    applyStaticLabels();
    renderR2Section();
    renderItems();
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
    const lang = detectLang(request, getCookie(cookieHeader, "gate_lang"));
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

      const headObj = await env.GATE_R2.head(verified.r2Key);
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

      const rangeHeader = request.headers.get("Range");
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
        if ((curQuota.usedBytes || 0) - (existingObj?.size || 0) + incomingBytes > R2_SAFE_UPLOAD_CAP_BYTES) {
          return Response.json(
            { ok: false, error: "R2 Free-Tier Kill Switch: upload would exceed 9.85 GB safe ceiling (10.00 GB free limit). Delete older MODs first." },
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
        if ((curQuota.usedBytes || 0) - (existingObj?.size || 0) + incomingBytes > R2_SAFE_UPLOAD_CAP_BYTES) {
          return Response.json(
            { ok: false, error: "R2 Free-Tier Kill Switch: upload would exceed 9.85 GB safe ceiling (10.00 GB free limit). Delete older MODs first." },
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
          ? body.blockedUserIds.map((s) => String(s).trim()).filter(Boolean)
          : [];
        cfg.allowFreeTrial = Boolean(body.allowFreeTrial);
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
