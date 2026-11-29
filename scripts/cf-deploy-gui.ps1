Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
Add-Type -AssemblyName System.Net.Http

[System.Net.ServicePointManager]::SecurityProtocol = [System.Net.SecurityProtocolType]::Tls12
[System.Windows.Forms.Application]::EnableVisualStyles()

$IsR2Edition = $true
$DefaultWorkerName = "patreon-gate-r2"
$DefaultKvTitle = "patreon-gate-r2-kv"
$DefaultR2Bucket = "patreon-gate-mods"
$R2ActivateUrl = "https://dash.cloudflare.com/?to=/:account/r2/overview"
$CfTokenUrl = "https://dash.cloudflare.com/profile/api-tokens?permissionGroupKeys=%5B%7B%22key%22%3A%22account_settings%22%2C%22type%22%3A%22read%22%7D%2C%7B%22key%22%3A%22workers_scripts%22%2C%22type%22%3A%22edit%22%7D%2C%7B%22key%22%3A%22workers_kv_storage%22%2C%22type%22%3A%22edit%22%7D%2C%7B%22key%22%3A%22workers_r2%22%2C%22type%22%3A%22edit%22%7D%2C%7B%22key%22%3A%22workers_routes%22%2C%22type%22%3A%22edit%22%7D%2C%7B%22key%22%3A%22zone%22%2C%22type%22%3A%22read%22%7D%5D&accountId=%2A&zoneId=all&name=patreon-gate-r2-setup-token"
$PatreonPortalUrl = "https://www.patreon.com/portal/registration/register-clients"

$RepoRoot = Split-Path -Parent $PSScriptRoot
$WorkerJsPath = Join-Path $RepoRoot "worker.js"
$TutorialHtmlPath = Join-Path $RepoRoot "【先看我】图文保姆级3分钟开通教程.html"
$ProfileDir = Join-Path $env:LOCALAPPDATA "PatreonGate"
$ProfilePath = Join-Path $ProfileDir "deploy-profile.json"

if (-not (Test-Path $WorkerJsPath)) {
    [System.Windows.Forms.MessageBox]::Show("未找到 worker.js 文件，请确保解压完整后再运行！`nworker.js not found in root folder!", "Error", "OK", "Error") | Out-Null
    exit 1
}

# ==================== Windows DPAPI Local Upgrade Memory (Zero Plaintext Secrets!) ====================
function Save-LocalUpgradeProfile([string]$WorkerName, [string]$CfToken) {
    if (-not $WorkerName -or -not $CfToken) { return }
    try {
        if (-not (Test-Path $ProfileDir)) {
            New-Item -ItemType Directory -Force -Path $ProfileDir | Out-Null
        }
        $sec = ConvertTo-SecureString -String $CfToken -AsPlainText -Force
        $enc = ConvertFrom-SecureString -SecureString $sec
        $obj = @{
            workerName = $WorkerName
            edition    = "r2"
            updatedUtc = (Get-Date).ToUniversalTime().ToString("o")
            encCfToken = $enc
        }
        $json = $obj | ConvertTo-Json -Compress
        [System.IO.File]::WriteAllText($ProfilePath, $json, [System.Text.Encoding]::UTF8)
    } catch {}
}

function Load-LocalUpgradeProfile {
    if (-not (Test-Path $ProfilePath)) { return $null }
    try {
        $raw = [System.IO.File]::ReadAllText($ProfilePath, [System.Text.Encoding]::UTF8)
        $obj = $raw | ConvertFrom-Json
        if (-not $obj.workerName -or -not $obj.encCfToken) { return $null }
        $sec = ConvertTo-SecureString -String $obj.encCfToken -ErrorAction Stop
        $bstr = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec)
        try {
            $plainToken = [System.Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr)
        } finally {
            [System.Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
        }
        if (-not $plainToken) { return $null }
        return @{
            workerName = [string]$obj.workerName
            edition    = [string]$obj.edition
            cfToken    = [string]$plainToken
        }
    } catch {
        return $null
    }
}

function Invoke-CfApi {
    param(
        [string]$Token,
        [string]$Method,
        [string]$PathUri,
        $JsonBody = $null
    )
    $uri = "https://api.cloudflare.com/client/v4$PathUri"
    $headers = @{ "Authorization" = "Bearer $Token" }
    $params = @{
        Uri         = $uri
        Method      = $Method
        Headers     = $headers
        ContentType = "application/json; charset=utf-8"
        ErrorAction = "Stop"
    }
    if ($null -ne $JsonBody) {
        $params["Body"] = [System.Text.Encoding]::UTF8.GetBytes(($JsonBody | ConvertTo-Json -Depth 8 -Compress))
    }
    try {
        return Invoke-RestMethod @params
    } catch {
        $errBody = ""
        if ($_.Exception.Response) {
            try {
                $sr = New-Object System.IO.StreamReader($_.Exception.Response.GetResponseStream())
                $errBody = $sr.ReadToEnd()
            } catch {}
        }
        throw "Cloudflare API ($Method $PathUri) 请求失败: $($_.Exception.Message) $errBody"
    }
}

function Upload-CfWorkerMultipart {
    param(
        [string]$Token,
        [string]$AccountId,
        [string]$ScriptName,
        [string]$CodePath,
        [hashtable]$MetadataObj
    )
    $client = New-Object System.Net.Http.HttpClient
    try {
        $client.DefaultRequestHeaders.Authorization = New-Object System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", $Token)
        $mp = New-Object System.Net.Http.MultipartFormDataContent

        $metaJson = $MetadataObj | ConvertTo-Json -Depth 10 -Compress
        $metaContent = New-Object System.Net.Http.StringContent($metaJson, [System.Text.Encoding]::UTF8, "application/json")
        $mp.Add($metaContent, "metadata")

        $codeBytes = [System.IO.File]::ReadAllBytes($CodePath)
        $fileContent = New-Object System.Net.Http.ByteArrayContent -ArgumentList (,$codeBytes)
        $fileContent.Headers.ContentType = [System.Net.Http.Headers.MediaTypeHeaderValue]::Parse("application/javascript+module")
        $mp.Add($fileContent, "worker.js", "worker.js")

        $url = "https://api.cloudflare.com/client/v4/accounts/$AccountId/workers/scripts/$ScriptName"
        $resp = $client.PutAsync($url, $mp).GetAwaiter().GetResult()
        $respText = $resp.Content.ReadAsStringAsync().GetAwaiter().GetResult()
        if (-not $resp.IsSuccessStatusCode) {
            throw "上传 Worker 失败 (HTTP $([int]$resp.StatusCode)): $respText"
        }
        return ($respText | ConvertFrom-Json)
    } finally {
        $client.Dispose()
    }
}

$script:SavedProfile = Load-LocalUpgradeProfile

# ==================== WinForms GUI ====================
$form = New-Object System.Windows.Forms.Form
$form.Text = "Patreon Gate R2 — Cloudflare 一键全自动配置与升级助手"
$form.Size = New-Object System.Drawing.Size(670, 775)
$form.StartPosition = "CenterScreen"
$form.FormBorderStyle = "FixedDialog"
$form.MaximizeBox = $false
$form.BackColor = [System.Drawing.Color]::FromArgb(15, 23, 42)
$form.ForeColor = [System.Drawing.Color]::FromArgb(248, 250, 252)
$fontMain = New-Object System.Drawing.Font("Microsoft YaHei UI", 9.5)
$fontBold = New-Object System.Drawing.Font("Microsoft YaHei UI", 10, [System.Drawing.FontStyle]::Bold)
$fontTitle = New-Object System.Drawing.Font("Microsoft YaHei UI", 13, [System.Drawing.FontStyle]::Bold)
$form.Font = $fontMain

$lblHeader = New-Object System.Windows.Forms.Label
$lblHeader.Text = "★ Patreon Gate R2 一键配置器 (KV + R2 自动部署)"
$lblHeader.Font = $fontTitle
$lblHeader.ForeColor = [System.Drawing.Color]::FromArgb(56, 189, 248)
$lblHeader.Location = New-Object System.Drawing.Point(22, 14)
$lblHeader.Size = New-Object System.Drawing.Size(475, 28)
$form.Controls.Add($lblHeader)

$btnOpenGuide = New-Object System.Windows.Forms.Button
$btnOpenGuide.Text = "★ 必看图文教程"
$btnOpenGuide.Font = $fontBold
$btnOpenGuide.Location = New-Object System.Drawing.Point(504, 12)
$btnOpenGuide.Size = New-Object System.Drawing.Size(130, 30)
$btnOpenGuide.BackColor = [System.Drawing.Color]::FromArgb(217, 119, 6)
$btnOpenGuide.ForeColor = [System.Drawing.Color]::White
$btnOpenGuide.FlatStyle = "Flat"
$btnOpenGuide.Add_Click({
    if (Test-Path $TutorialHtmlPath) {
        Start-Process $TutorialHtmlPath
    } else {
        Start-Process "https://github.com/BakaMai/patreon-gate-r2"
    }
})
$form.Controls.Add($btnOpenGuide)

$lblSub = New-Object System.Windows.Forms.Label
$lblSub.Text = "请先登录好 Cloudflare 与 Patreon 账号（开通 R2 直接绑自己的 PayPal 即可，`$0/月 + 9.85GB 自动防超额保护）。"
$lblSub.ForeColor = [System.Drawing.Color]::FromArgb(148, 163, 184)
$lblSub.Location = New-Object System.Drawing.Point(24, 44)
$lblSub.Size = New-Object System.Drawing.Size(615, 32)
$form.Controls.Add($lblSub)

# 3-Button Quick Helper Bar
$btnOpenR2 = New-Object System.Windows.Forms.Button
$btnOpenR2.Text = "① 首次必点: 开通免费 R2"
$btnOpenR2.Location = New-Object System.Drawing.Point(24, 80)
$btnOpenR2.Size = New-Object System.Drawing.Size(185, 32)
$btnOpenR2.BackColor = [System.Drawing.Color]::FromArgb(13, 148, 136)
$btnOpenR2.ForeColor = [System.Drawing.Color]::White
$btnOpenR2.FlatStyle = "Flat"
$btnOpenR2.Add_Click({ Start-Process $R2ActivateUrl })
$form.Controls.Add($btnOpenR2)

$btnOpenCf = New-Object System.Windows.Forms.Button
$btnOpenCf.Text = "② 生成 Cloudflare 配置令牌"
$btnOpenCf.Location = New-Object System.Drawing.Point(218, 80)
$btnOpenCf.Size = New-Object System.Drawing.Size(222, 32)
$btnOpenCf.BackColor = [System.Drawing.Color]::FromArgb(2, 132, 199)
$btnOpenCf.ForeColor = [System.Drawing.Color]::White
$btnOpenCf.FlatStyle = "Flat"
$btnOpenCf.Add_Click({ Start-Process $CfTokenUrl })
$form.Controls.Add($btnOpenCf)

$btnOpenPatreon = New-Object System.Windows.Forms.Button
$btnOpenPatreon.Text = "③ 打开 Patreon 领钥匙"
$btnOpenPatreon.Location = New-Object System.Drawing.Point(449, 80)
$btnOpenPatreon.Size = New-Object System.Drawing.Point(185, 32)
$btnOpenPatreon.BackColor = [System.Drawing.Color]::FromArgb(51, 65, 85)
$btnOpenPatreon.ForeColor = [System.Drawing.Color]::White
$btnOpenPatreon.FlatStyle = "Flat"
$btnOpenPatreon.Add_Click({ Start-Process $PatreonPortalUrl })
$form.Controls.Add($btnOpenPatreon)

# ==================== 1-Click Returning Author Lossless Upgrade Bar ====================
$pnlUpgrade = New-Object System.Windows.Forms.Panel
$pnlUpgrade.Location = New-Object System.Drawing.Point(24, 120)
$pnlUpgrade.Size = New-Object System.Drawing.Size(610, 48)
$pnlUpgrade.BorderStyle = "FixedSingle"
if ($script:SavedProfile) {
    $pnlUpgrade.BackColor = [System.Drawing.Color]::FromArgb(6, 78, 59)
} else {
    $pnlUpgrade.BackColor = [System.Drawing.Color]::FromArgb(23, 37, 84)
}
$form.Controls.Add($pnlUpgrade)

$lblUpgrade = New-Object System.Windows.Forms.Label
$lblUpgrade.Location = New-Object System.Drawing.Point(10, 6)
$lblUpgrade.Size = New-Object System.Drawing.Size(390, 36)
if ($script:SavedProfile) {
    $lblUpgrade.ForeColor = [System.Drawing.Color]::FromArgb(167, 243, 208)
    $lblUpgrade.Text = "√ 已识别本机部署过的门禁 [$($script:SavedProfile.workerName)]！`r`n老用户更新版本无需重填下方任何信息，直接点右侧一键升级 ->"
} else {
    $lblUpgrade.ForeColor = [System.Drawing.Color]::FromArgb(191, 219, 254)
    $lblUpgrade.Text = "老用户换电脑升级版本？无需重填 Patreon 钥匙！`r`n只需填下方【第 1 栏 CF 令牌】，点右侧按钮自动找回并无损升级 ->"
}
$pnlUpgrade.Controls.Add($lblUpgrade)

$btnQuickUpgrade = New-Object System.Windows.Forms.Button
$btnQuickUpgrade.Text = "↻ 老用户一键无损升级"
$btnQuickUpgrade.Font = $fontBold
$btnQuickUpgrade.Location = New-Object System.Drawing.Point(408, 7)
$btnQuickUpgrade.Size = New-Object System.Drawing.Size(190, 32)
$btnQuickUpgrade.BackColor = [System.Drawing.Color]::FromArgb(16, 185, 129)
$btnQuickUpgrade.ForeColor = [System.Drawing.Color]::White
$btnQuickUpgrade.FlatStyle = "Flat"
$pnlUpgrade.Controls.Add($btnQuickUpgrade)

function Add-FieldRow {
    param([int]$Y, [string]$LabelText, [string]$DefaultVal = "", [bool]$IsSecret = $false)
    $lbl = New-Object System.Windows.Forms.Label
    $lbl.Text = $LabelText
    $lbl.Font = $fontBold
    $lbl.ForeColor = [System.Drawing.Color]::FromArgb(226, 232, 240)
    $lbl.Location = New-Object System.Drawing.Point(24, $Y)
    $lbl.Size = New-Object System.Drawing.Size(610, 20)
    $form.Controls.Add($lbl)

    $tb = New-Object System.Windows.Forms.TextBox
    $tb.Text = $DefaultVal
    $tb.Location = New-Object System.Drawing.Point(24, ($Y + 22))
    $tb.Size = New-Object System.Drawing.Size(610, 26)
    $tb.BackColor = [System.Drawing.Color]::FromArgb(30, 41, 59)
    $tb.ForeColor = [System.Drawing.Color]::White
    $tb.BorderStyle = "FixedSingle"
    if ($IsSecret) { $tb.UseSystemPasswordChar = $true }
    $form.Controls.Add($tb)
    return $tb
}

$initWorkerVal = if ($script:SavedProfile) { $script:SavedProfile.workerName } else { $DefaultWorkerName }

$tbCfToken = Add-FieldRow -Y 178 -LabelText "1. Cloudflare API Token (点上方按钮 ② 生成后粘贴；本机老用户升级可留空)：" -IsSecret $true
$tbWorkerName = Add-FieldRow -Y 234 -LabelText "2. 给您的发链门禁起个英文名 (仅限小写字母/数字/横杠，如 my-mod-vip)：" -DefaultVal $initWorkerVal
$tbCustomDomain = Add-FieldRow -Y 290 -LabelText "3. 绑定自定义二级域名 (选填，没有域名请直接留空用免费 workers.dev)：" -DefaultVal ""
$tbClientId = Add-FieldRow -Y 346 -LabelText "4. Patreon 客户端 ID (没有复制按钮的那行白字！鼠标拖选复制，切勿点第1个复制框)："
$tbClientSecret = Add-FieldRow -Y 402 -LabelText "5. Patreon 客户端密钥 (点第 1 个灰框复制图标 —— [严禁]点底下创作者访问令牌！)：" -IsSecret $true
$tbCreatorEmail = Add-FieldRow -Y 458 -LabelText "6. 您本人登录 Patreon 的邮箱 (首次安装必填，用于自动锁死后台权限)："

$btnDeploy = New-Object System.Windows.Forms.Button
$btnDeploy.Text = "⚡ 首次全新安装：创建存储并上线"
$btnDeploy.Font = $fontBold
$btnDeploy.Location = New-Object System.Drawing.Point(24, 520)
$btnDeploy.Size = New-Object System.Drawing.Size(400, 40)
$btnDeploy.BackColor = [System.Drawing.Color]::FromArgb(22, 163, 74)
$btnDeploy.ForeColor = [System.Drawing.Color]::White
$btnDeploy.FlatStyle = "Flat"
$form.Controls.Add($btnDeploy)

$btnCopyCb = New-Object System.Windows.Forms.Button
$btnCopyCb.Text = "🔗 预生成/复制回调网址"
$btnCopyCb.Font = $fontBold
$btnCopyCb.Enabled = $true
$btnCopyCb.Location = New-Object System.Drawing.Point(434, 520)
$btnCopyCb.Size = New-Object System.Drawing.Size(200, 40)
$btnCopyCb.BackColor = [System.Drawing.Color]::FromArgb(2, 132, 199)
$btnCopyCb.ForeColor = [System.Drawing.Color]::White
$btnCopyCb.FlatStyle = "Flat"
$form.Controls.Add($btnCopyCb)

$tbLog = New-Object System.Windows.Forms.TextBox
$tbLog.Multiline = $true
$tbLog.ScrollBars = "Vertical"
$tbLog.ReadOnly = $true
$tbLog.Location = New-Object System.Drawing.Point(24, 572)
$tbLog.Size = New-Object System.Drawing.Size(610, 148)
$tbLog.BackColor = [System.Drawing.Color]::FromArgb(9, 14, 26)
$tbLog.ForeColor = [System.Drawing.Color]::FromArgb(134, 239, 172)
$tbLog.BorderStyle = "FixedSingle"
$tbLog.Text = if ($script:SavedProfile) {
    "准备就绪：检测到本机已有门禁 [$($script:SavedProfile.workerName)]！若更新版本，直接点击上方绿色【↻ 老用户一键无损升级】即可。"
} else {
    "准备就绪：首次使用请填写必填项（1、2、4、5、6）后点击绿色全新安装按钮。"
}
$form.Controls.Add($tbLog)

$script:FinalCallbackUrl = ""

function Set-SafeClipboard([string]$text) {
    if (-not $text) { return $false }
    try {
        [System.Windows.Forms.Clipboard]::SetDataObject($text, $true, 10, 80)
        return $true
    } catch {
        try {
            Set-Clipboard -Value $text -ErrorAction Stop
            return $true
        } catch {
            return $false
        }
    }
}

function Write-GuiLog([string]$msg) {
    $ts = (Get-Date).ToString("HH:mm:ss")
    $tbLog.AppendText("`r`n[$ts] $msg")
    [System.Windows.Forms.Application]::DoEvents()
}

$btnCopyCb.Add_Click({
    if ($script:FinalCallbackUrl) {
        [void](Set-SafeClipboard $script:FinalCallbackUrl)
        [System.Windows.Forms.MessageBox]::Show("已复制到剪贴板：`n$($script:FinalCallbackUrl)`n`n请粘贴到 Patreon 开发者页面的 Redirect URIs 中并回车保存！", "复制成功", "OK", "Information") | Out-Null
        return
    }

    $cfToken = $tbCfToken.Text.Trim()
    if (-not $cfToken -and $script:SavedProfile) { $cfToken = $script:SavedProfile.cfToken }
    $workerName = ($tbWorkerName.Text.Trim().ToLower() -replace "[^a-z0-9-]", "").Trim("-")
    $customDom = ($tbCustomDomain.Text.Trim().ToLower() -replace "^https?://", "").TrimEnd("/")

    if (-not $cfToken -or -not $workerName) {
        [System.Windows.Forms.MessageBox]::Show("请先填写【第 1 栏 Cloudflare API Token】和【第 2 栏 门禁英文名】，再点此按钮即可提前算出您的真实 .workers.dev 回调网址！", "提示", "OK", "Information") | Out-Null
        return
    }

    $btnCopyCb.Enabled = $false
    try {
        if ($customDom) {
            $script:FinalCallbackUrl = "https://$customDom/auth/callback"
        } else {
            Write-GuiLog "正在读取您的 Cloudflare 专属 .workers.dev 子域..."
            $accResp = Invoke-CfApi -Token $cfToken -Method "GET" -PathUri "/accounts"
            if (-not $accResp.result -or $accResp.result.Count -eq 0) {
                throw "无法读取 Cloudflare 账号，请检查第 1 栏 API Token 是否粘贴正确！"
            }
            $accountId = $accResp.result[0].id
            $subName = ""
            try {
                $subResp = Invoke-CfApi -Token $cfToken -Method "GET" -PathUri "/accounts/$accountId/workers/subdomain"
                $subName = $subResp.result.subdomain
            } catch {
                $autoSub = "$workerName-$(Get-Random -Minimum 1000 -Maximum 9999)"
                $subCreate = Invoke-CfApi -Token $cfToken -Method "PUT" -PathUri "/accounts/$accountId/workers/subdomain" -JsonBody @{ subdomain = $autoSub }
                $subName = $subCreate.result.subdomain
            }
            $script:FinalCallbackUrl = "https://$workerName.$subName.workers.dev/auth/callback"
        }
        [void](Set-SafeClipboard $script:FinalCallbackUrl)
        Write-GuiLog "√ 已预生成并复制真实回调网址: $($script:FinalCallbackUrl)"
        [System.Windows.Forms.MessageBox]::Show(
            "已为您提前算出并复制真实回调网址：`n`n$($script:FinalCallbackUrl)`n`n现在点上方【③ 打开 Patreon 领钥匙】创建客户端时，直接把这串网址粘贴进 Redirect URIs 即可一步到位（部署完都不用再回头改了）！",
            "真实回调网址已复制",
            "OK",
            "Information"
        ) | Out-Null
    } catch {
        Write-GuiLog "X 预生成回调网址失败: $($_.Exception.Message)"
        [System.Windows.Forms.MessageBox]::Show("预生成回调网址失败：`n$($_.Exception.Message)", "错误", "OK", "Error") | Out-Null
    } finally {
        $btnCopyCb.Enabled = $true
    }
})

# ==================== 1-Click Lossless Upgrade Handler (Inherits Secrets + KV + R2!) ====================
$btnQuickUpgrade.Add_Click({
    $typedToken = $tbCfToken.Text.Trim()
    $useToken = if ($typedToken) { $typedToken } elseif ($script:SavedProfile) { $script:SavedProfile.cfToken } else { "" }

    if (-not $useToken) {
        [System.Windows.Forms.MessageBox]::Show(
            "本机尚未记录过您的升级令牌！`n`n老用户免填钥匙升级方法：`n1. 点击上方蓝色按钮【② 生成 Cloudflare 配置令牌】，粘贴到【第 1 栏】（下方 Patreon 信息完全不用填！）；`n2. 再次点击【↻ 老用户一键无损升级】即可自动扫描找回您的门禁并完成更新！",
            "请提供 Cloudflare 令牌",
            "OK",
            "Information"
        ) | Out-Null
        return
    }

    $btnQuickUpgrade.Enabled = $false
    $btnDeploy.Enabled = $false
    $tbLog.Text = ">>> 开始执行老用户一键无损升级 (保留全部 R2 文件、档位设置与密钥)..."
    try {
        Write-GuiLog "[1/3] 正在验证 Cloudflare 账号权限..."
        $accResp = Invoke-CfApi -Token $useToken -Method "GET" -PathUri "/accounts"
        if (-not $accResp.result -or $accResp.result.Count -eq 0) {
            throw "未能通过该令牌读取到 Cloudflare 账号（可能旧令牌已被删除）。请点上方按钮 ② 重新生成一个新令牌粘贴到第 1 栏再点升级！"
        }
        $accountId = $accResp.result[0].id
        Write-GuiLog "已识别 Cloudflare Account ID: $accountId"

        Write-GuiLog "[2/3] 正在定位您已部署的门禁 Worker..."
        $candidateName = ($tbWorkerName.Text.Trim().ToLower() -replace "[^a-z0-9-]", "").Trim("-")
        $targetWorker = ""
        $existingBindings = $null

        if ($candidateName) {
            try {
                $stResp = Invoke-CfApi -Token $useToken -Method "GET" -PathUri "/accounts/$accountId/workers/scripts/$candidateName/settings"
                if ($stResp.result -and $stResp.result.bindings) {
                    $hasGateBinding = $stResp.result.bindings | Where-Object { $_.name -eq "GATE_KV" -or $_.name -eq "GATE_R2" }
                    if ($hasGateBinding) {
                        $targetWorker = $candidateName
                        $existingBindings = $stResp.result.bindings
                    }
                }
            } catch {}
        }

        if (-not $targetWorker) {
            Write-GuiLog "正在自动扫描您账号下的所有门禁实例..."
            $scriptsResp = Invoke-CfApi -Token $useToken -Method "GET" -PathUri "/accounts/$accountId/workers/scripts"
            $foundGates = @()
            foreach ($sc in ($scriptsResp.result | Where-Object { $_.id })) {
                try {
                    $st = Invoke-CfApi -Token $useToken -Method "GET" -PathUri "/accounts/$accountId/workers/scripts/$($sc.id)/settings"
                    $isGate = $st.result.bindings | Where-Object { $_.name -eq "GATE_KV" }
                    if ($isGate) {
                        $foundGates += @{ name = [string]$sc.id; bindings = $st.result.bindings }
                    }
                } catch {}
            }
            if ($foundGates.Count -eq 0) {
                throw "在您的 Cloudflare 账号下未找到任何已安装过的门禁！如果您是第一次使用，请填写第 1~6 栏并点击下方【首次全新安装】按钮。"
            } elseif ($foundGates.Count -eq 1) {
                $targetWorker = $foundGates[0].name
                $existingBindings = $foundGates[0].bindings
                $tbWorkerName.Text = $targetWorker
            } else {
                $namesJoined = ($foundGates | ForEach-Object { $_.name }) -join " , "
                throw "检测到您账号下有多个门禁实例：[$namesJoined]！请在【第 2 栏】填入您本次要升级的那一个英文名，然后再点升级按钮！"
            }
        }
        Write-GuiLog "已锁定目标门禁: $targetWorker"

        $upgradeBindings = @()
        foreach ($b in $existingBindings) {
            $upgradeBindings += @{ type = "inherit"; name = [string]$b.name }
        }

        Write-GuiLog "[3/3] 正在热更新最新版内核代码 (继承全部存储与密钥)..."
        $metaObj = @{
            main_module        = "worker.js"
            compatibility_date = "2026-03-01"
            bindings           = $upgradeBindings
        }
        Upload-CfWorkerMultipart -Token $useToken -AccountId $accountId -ScriptName $targetWorker -CodePath $WorkerJsPath -MetadataObj $metaObj | Out-Null

        Save-LocalUpgradeProfile -WorkerName $targetWorker -CfToken $useToken
        $script:SavedProfile = Load-LocalUpgradeProfile
        $pnlUpgrade.BackColor = [System.Drawing.Color]::FromArgb(6, 78, 59)
        $lblUpgrade.ForeColor = [System.Drawing.Color]::FromArgb(167, 243, 208)
        $lblUpgrade.Text = "√ 已识别本机部署过的门禁 [$targetWorker]！`r`n老用户更新版本无需重填下方任何信息，直接点右侧一键升级 ->"

        Write-GuiLog "√ 无损升级全部完成！您的所有文件与配置均 100% 完好保留！"
        [System.Windows.Forms.MessageBox]::Show(
            "一键无损升级成功！`n`n已将门禁 [$targetWorker] 热更新至最新版本！`n`n√ 原有 R2 网盘内全部 MOD 文件 100% 保留`n√ 原有档位绑定与黑名单设置 100% 保留`n√ 原有 Patreon 加密密钥与回调网址保持不变！",
            "升级成功",
            "OK",
            "Information"
        ) | Out-Null
    } catch {
        Write-GuiLog "X 升级中断: $($_.Exception.Message)"
        [System.Windows.Forms.MessageBox]::Show("升级未完成：`n`n$($_.Exception.Message)", "提示", "OK", "Warning") | Out-Null
    } finally {
        $btnQuickUpgrade.Enabled = $true
        $btnDeploy.Enabled = $true
    }
})

# ==================== First-Time Full Setup Handler ====================
$btnDeploy.Add_Click({
    $cfToken = $tbCfToken.Text.Trim()
    if (-not $cfToken -and $script:SavedProfile) { $cfToken = $script:SavedProfile.cfToken }
    $workerName = ($tbWorkerName.Text.Trim().ToLower() -replace "[^a-z0-9-]", "").Trim("-")
    $customDom = ($tbCustomDomain.Text.Trim().ToLower() -replace "^https?://", "").TrimEnd("/")
    $pClientId = $tbClientId.Text.Trim()
    $pClientSec = $tbClientSecret.Text.Trim()
    $cEmail = $tbCreatorEmail.Text.Trim()

    if (-not $cfToken -or -not $workerName -or -not $pClientId -or -not $pClientSec -or -not $cEmail) {
        [System.Windows.Forms.MessageBox]::Show("首次全新安装请把必填项（1、2、4、5、6）填写完整！`n`n（如果您之前已经安装过，只是想更新版本，请直接点击上方的绿色【↻ 老用户一键无损升级】按钮！）", "提示", "OK", "Warning") | Out-Null
        return
    }
    if ($pClientId -eq $pClientSec) {
        [System.Windows.Forms.MessageBox]::Show("检测到您把【第 4 栏 客户端 ID】和【第 5 栏 客户端密钥】填成了完全一样的一串字符！`n`n请回到 Patreon 客户端展开钥匙：第 1 行白字拖选填第 4 栏，第 1 个灰框复制填第 5 栏！", "钥匙填重警告", "OK", "Error") | Out-Null
        return
    }
    if ($pClientId.StartsWith("cfut_") -or $pClientSec.StartsWith("cfut_")) {
        [System.Windows.Forms.MessageBox]::Show("检测到您把 Cloudflare 的令牌 (cfut_...) 误粘进了 Patreon 钥匙栏（第 4/5 栏）！请检查后重新粘贴。", "钥匙填错警告", "OK", "Error") | Out-Null
        return
    }

    # Pre-verify Patreon Client ID + Client Secret pair (catches swapped Row 4/5 or Creator Access Token!)
    try {
        $chkClient = New-Object System.Net.Http.HttpClient
        $chkClient.Timeout = [TimeSpan]::FromSeconds(5)
        $chkClient.DefaultRequestHeaders.TryAddWithoutValidation("User-Agent", "PatreonGateSetupCheck/1.0") | Out-Null
        $chkForm = New-Object System.Net.Http.FormUrlEncodedContent(@(
            (New-Object "System.Collections.Generic.KeyValuePair[string,string]" ("grant_type", "authorization_code")),
            (New-Object "System.Collections.Generic.KeyValuePair[string,string]" ("code", "setup_preflight_probe")),
            (New-Object "System.Collections.Generic.KeyValuePair[string,string]" ("client_id", $pClientId)),
            (New-Object "System.Collections.Generic.KeyValuePair[string,string]" ("client_secret", $pClientSec)),
            (New-Object "System.Collections.Generic.KeyValuePair[string,string]" ("redirect_uri", "https://example.com"))
        ))
        $chkResp = $chkClient.PostAsync("https://www.patreon.com/api/oauth2/token", $chkForm).GetAwaiter().GetResult()
        $chkBody = $chkResp.Content.ReadAsStringAsync().GetAwaiter().GetResult()
        $chkClient.Dispose()
        if ($chkBody -match '"error"\s*:\s*"invalid_client"') {
            [System.Windows.Forms.MessageBox]::Show(
                "⛔ Patreon 钥匙核验失败：您填错了【第 4 栏】或【第 5 栏】！`n`n最常见错因（99% 的人都踩过）：`n• Patreon 页面上的【客户端 ID】是一行纯文字（右边没有复制小图标）！很多老师漏看了它，把下面第 1 个带复制按钮的【客户端密钥】粘进了第 4 栏，又把【创作者访问令牌】粘进了第 5 栏！`n`n正确填法（请点右上角 ★ 必看图文教程 看截图 3-B 红字 4、5）：`n• 第 4 栏：用鼠标左键拖选复制【客户端 ID】那行白字`n• 第 5 栏：点第 1 个灰色密码框右边的复制图标（客户端密钥）`n• 底下两行【创作者访问令牌 / 更新令牌】严禁触碰！",
                "第 4 / 5 栏钥匙填错拦截",
                "OK",
                "Error"
            ) | Out-Null
            return
        }
    } catch {}

    $btnDeploy.Enabled = $false
    $btnQuickUpgrade.Enabled = $false
    $tbLog.Text = ">>> 开始执行自动化配置..."
    try {
        Write-GuiLog "[1/5] 正在验证 Cloudflare 账号权限..."
        $accResp = Invoke-CfApi -Token $cfToken -Method "GET" -PathUri "/accounts"
        if (-not $accResp.result -or $accResp.result.Count -eq 0) {
            throw "未读取到任何 Cloudflare 账号，请检查 API Token 是否正确！"
        }
        $accountId = $accResp.result[0].id
        Write-GuiLog "已识别 Cloudflare Account ID: $accountId"

        $kvTitle = "$workerName-kv"
        if ($kvTitle.Length -lt 3) { $kvTitle = $DefaultKvTitle }
        Write-GuiLog "[2/5] 正在检查 / 创建 Workers KV 命名空间 ($kvTitle)..."
        $kvList = Invoke-CfApi -Token $cfToken -Method "GET" -PathUri "/accounts/$accountId/storage/kv/namespaces?per_page=100"
        $existingKv = $kvList.result | Where-Object { $_.title -eq $kvTitle } | Select-Object -First 1
        if ($existingKv) {
            $kvId = $existingKv.id
            Write-GuiLog "复用已有 KV 命名空间: $kvId"
        } else {
            $createdKv = Invoke-CfApi -Token $cfToken -Method "POST" -PathUri "/accounts/$accountId/storage/kv/namespaces" -JsonBody @{ title = $kvTitle }
            $kvId = $createdKv.result.id
            Write-GuiLog "新建 KV 命名空间成功: $kvId"
        }

        $bucketName = "$workerName-mods"
        if ($bucketName.Length -lt 3) { $bucketName = $DefaultR2Bucket }
        Write-GuiLog "[3/5] 正在检查 / 创建免费 R2 存储桶 ($bucketName)..."
        try {
            $r2List = Invoke-CfApi -Token $cfToken -Method "GET" -PathUri "/accounts/$accountId/r2/buckets"
            $bucketsArr = if ($r2List.result.buckets) { $r2List.result.buckets } else { $r2List.result }
            $existingR2 = $bucketsArr | Where-Object { $_.name -eq $bucketName } | Select-Object -First 1
            if ($existingR2) {
                Write-GuiLog "复用已有 R2 存储桶: $bucketName"
            } else {
                Invoke-CfApi -Token $cfToken -Method "POST" -PathUri "/accounts/$accountId/r2/buckets" -JsonBody @{ name = $bucketName } | Out-Null
                Write-GuiLog "新建 R2 存储桶成功: $bucketName"
            }
        } catch {
            Start-Process "https://dash.cloudflare.com/$accountId/r2/overview"
            throw "检测到您的 Cloudflare 账号尚未激活免费 R2 网盘！`n`n已自动为您在浏览器弹开 R2 开通页面：付款方式直接绑定您自己的 PayPal 即可（`$0/月，享 10GB 免费空间且内置 9.85GB 防超额拉闸），点击蓝色激活按钮后回来再点一次开始即可！"
        }

        Write-GuiLog "[4/5] 正在上传 worker.js 并写入硬件加密 Secrets..."
        $bindings = @(
            @{ type = "kv_namespace"; name = "GATE_KV"; namespace_id = $kvId },
            @{ type = "r2_bucket"; name = "GATE_R2"; bucket_name = $bucketName },
            @{ type = "secret_text"; name = "PATREON_CLIENT_ID"; text = $pClientId },
            @{ type = "secret_text"; name = "PATREON_CLIENT_SECRET"; text = $pClientSec },
            @{ type = "secret_text"; name = "CREATOR_EMAIL"; text = $cEmail }
        )
        $metaObj = @{
            main_module        = "worker.js"
            compatibility_date = "2026-03-01"
            bindings           = $bindings
        }
        Upload-CfWorkerMultipart -Token $cfToken -AccountId $accountId -ScriptName $workerName -CodePath $WorkerJsPath -MetadataObj $metaObj | Out-Null
        Write-GuiLog "Worker 代码与加密机密部署成功！"

        Write-GuiLog "[5/5] 正在激活访问域名与回调地址..."
        $baseOrigin = ""
        if ($customDom) {
            $zonesResp = Invoke-CfApi -Token $cfToken -Method "GET" -PathUri "/zones?per_page=50"
            $matchedZone = $zonesResp.result | Where-Object { $customDom -eq $_.name -or $customDom.EndsWith("." + $_.name) } | Select-Object -First 1
            if (-not $matchedZone) {
                throw "在您的 Cloudflare 账号下未找到域名 [$customDom] 所属的主域名托管记录，请检查拼写或留空使用免费 workers.dev！"
            }
            Invoke-CfApi -Token $cfToken -Method "PUT" -PathUri "/accounts/$accountId/workers/domains" -JsonBody @{
                hostname = $customDom
                service  = $workerName
                zone_id  = $matchedZone.id
            } | Out-Null
            $baseOrigin = "https://$customDom"
            Write-GuiLog "已成功绑定自定义域名: $baseOrigin"
        } else {
            $subName = ""
            try {
                $subResp = Invoke-CfApi -Token $cfToken -Method "GET" -PathUri "/accounts/$accountId/workers/subdomain"
                $subName = $subResp.result.subdomain
            } catch {
                $autoSub = "$workerName-$(Get-Random -Minimum 1000 -Maximum 9999)"
                $subCreate = Invoke-CfApi -Token $cfToken -Method "PUT" -PathUri "/accounts/$accountId/workers/subdomain" -JsonBody @{ subdomain = $autoSub }
                $subName = $subCreate.result.subdomain
            }
            Invoke-CfApi -Token $cfToken -Method "POST" -PathUri "/accounts/$accountId/workers/scripts/$workerName/subdomain" -JsonBody @{ enabled = $true } | Out-Null
            $baseOrigin = "https://$workerName.$subName.workers.dev"
            Write-GuiLog "已激活默认免费域名: $baseOrigin"
        }

        Save-LocalUpgradeProfile -WorkerName $workerName -CfToken $cfToken
        $script:SavedProfile = Load-LocalUpgradeProfile
        $pnlUpgrade.BackColor = [System.Drawing.Color]::FromArgb(6, 78, 59)
        $lblUpgrade.ForeColor = [System.Drawing.Color]::FromArgb(167, 243, 208)
        $lblUpgrade.Text = "√ 已识别本机部署过的门禁 [$workerName]！`r`n老用户更新版本无需重填下方任何信息，直接点右侧一键升级 ->"

        $script:FinalCallbackUrl = "$baseOrigin/auth/callback"
        $adminUrl = "$baseOrigin/admin"
        $btnCopyCb.Enabled = $true
        $copiedOk = Set-SafeClipboard $script:FinalCallbackUrl
        $copyHint = if ($copiedOk) { "已自动复制到剪贴板！" } else { "请点击窗口右侧「复制回调网址」按钮复制！" }
        Write-GuiLog "√ 全部配置完成！回调地址: $($script:FinalCallbackUrl)"

        $ans = [System.Windows.Forms.MessageBox]::Show(
            "一键配置成功！（已在本机加密记住您的门禁，日后升级新版本只需点一下升级按钮即可！）`n`n1. 您的专属 Patreon 回调网址（$copyHint）：`n$($script:FinalCallbackUrl)`n[注意] 请务必先将此网址粘贴进 Patreon 开发者后台的 Redirect URIs 并保存！`n`n2. 您的创作者管理后台：`n$adminUrl`n`n是否立即在浏览器中打开管理后台？",
            "部署成功",
            "YesNo",
            "Information"
        )
        if ($ans -eq "Yes") {
            Start-Process $adminUrl
        }
    } catch {
        Write-GuiLog "X 错误: $($_.Exception.Message)"
        [System.Windows.Forms.MessageBox]::Show("配置过程中断：`n`n$($_.Exception.Message)", "配置失败", "OK", "Error") | Out-Null
    } finally {
        $btnDeploy.Enabled = $true
        $btnQuickUpgrade.Enabled = $true
    }
})

[void]$form.ShowDialog()
