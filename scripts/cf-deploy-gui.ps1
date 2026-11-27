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

if (-not (Test-Path $WorkerJsPath)) {
    [System.Windows.Forms.MessageBox]::Show("未找到 worker.js 文件，请确保解压完整后再运行！`nworker.js not found in root folder!", "Error", "OK", "Error") | Out-Null
    exit 1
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

# ==================== WinForms GUI ====================
$form = New-Object System.Windows.Forms.Form
$form.Text = "Patreon Gate R2 — Cloudflare 一键自动配置助手 (免命令行)"
$form.Size = New-Object System.Drawing.Size(670, 715)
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
$lblHeader.Text = "★ Patreon Gate R2 一键配置器 (自动建 KV + R2 + 部署加密密钥)"
$lblHeader.Font = $fontTitle
$lblHeader.ForeColor = [System.Drawing.Color]::FromArgb(56, 189, 248)
$lblHeader.Location = New-Object System.Drawing.Point(22, 16)
$lblHeader.Size = New-Object System.Drawing.Size(620, 28)
$form.Controls.Add($lblHeader)

$lblSub = New-Object System.Windows.Forms.Label
$lblSub.Text = "请先自行登录好 Cloudflare 与 Patreon 账号。所有密钥仅在内存直传您私人 Cloudflare 加密保险箱，本工具绝不落盘保存。"
$lblSub.ForeColor = [System.Drawing.Color]::FromArgb(148, 163, 184)
$lblSub.Location = New-Object System.Drawing.Point(24, 46)
$lblSub.Size = New-Object System.Drawing.Size(615, 34)
$form.Controls.Add($lblSub)

# 3-Button Quick Helper Bar (Zero Menu Hunting!)
$btnOpenR2 = New-Object System.Windows.Forms.Button
$btnOpenR2.Text = "① 首次必点: 开通免费 R2"
$btnOpenR2.Location = New-Object System.Drawing.Point(24, 84)
$btnOpenR2.Size = New-Object System.Drawing.Size(185, 32)
$btnOpenR2.BackColor = [System.Drawing.Color]::FromArgb(13, 148, 136)
$btnOpenR2.ForeColor = [System.Drawing.Color]::White
$btnOpenR2.FlatStyle = "Flat"
$btnOpenR2.Add_Click({ Start-Process $R2ActivateUrl })
$form.Controls.Add($btnOpenR2)

$btnOpenCf = New-Object System.Windows.Forms.Button
$btnOpenCf.Text = "② 生成 Cloudflare 配置令牌"
$btnOpenCf.Location = New-Object System.Drawing.Point(218, 84)
$btnOpenCf.Size = New-Object System.Drawing.Size(222, 32)
$btnOpenCf.BackColor = [System.Drawing.Color]::FromArgb(2, 132, 199)
$btnOpenCf.ForeColor = [System.Drawing.Color]::White
$btnOpenCf.FlatStyle = "Flat"
$btnOpenCf.Add_Click({ Start-Process $CfTokenUrl })
$form.Controls.Add($btnOpenCf)

$btnOpenPatreon = New-Object System.Windows.Forms.Button
$btnOpenPatreon.Text = "③ 打开 Patreon 领钥匙"
$btnOpenPatreon.Location = New-Object System.Drawing.Point(449, 84)
$btnOpenPatreon.Size = New-Object System.Drawing.Size(185, 32)
$btnOpenPatreon.BackColor = [System.Drawing.Color]::FromArgb(51, 65, 85)
$btnOpenPatreon.ForeColor = [System.Drawing.Color]::White
$btnOpenPatreon.FlatStyle = "Flat"
$btnOpenPatreon.Add_Click({ Start-Process $PatreonPortalUrl })
$form.Controls.Add($btnOpenPatreon)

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

$tbCfToken = Add-FieldRow -Y 126 -LabelText "1. Cloudflare API Token (点上方按钮 ② 生成后粘贴)：" -IsSecret $true
$tbWorkerName = Add-FieldRow -Y 182 -LabelText "2. 给您的发链门禁起个英文名 (仅限小写字母/数字/横杠，如 my-mod-vip)：" -DefaultVal $DefaultWorkerName
$tbCustomDomain = Add-FieldRow -Y 238 -LabelText "3. 绑定自定义二级域名 (选填，没有域名请直接留空用免费 workers.dev)：" -DefaultVal ""
$tbClientId = Add-FieldRow -Y 294 -LabelText "4. Patreon Client ID (粘贴 Patreon 开发者页第 1 行)："
$tbClientSecret = Add-FieldRow -Y 350 -LabelText "5. Patreon Client Secret (粘贴第 2 行 Secret —— [注意]严禁粘贴下方 Access Token！)：" -IsSecret $true
$tbCreatorEmail = Add-FieldRow -Y 406 -LabelText "6. 您本人登录 Patreon 的邮箱 (CREATOR_EMAIL，用于首次登录自动锁死后台权限)："

$btnDeploy = New-Object System.Windows.Forms.Button
$btnDeploy.Text = "⚡ 开始一键全自动创建存储并上线"
$btnDeploy.Font = $fontBold
$btnDeploy.Location = New-Object System.Drawing.Point(24, 468)
$btnDeploy.Size = New-Object System.Drawing.Size(400, 40)
$btnDeploy.BackColor = [System.Drawing.Color]::FromArgb(22, 163, 74)
$btnDeploy.ForeColor = [System.Drawing.Color]::White
$btnDeploy.FlatStyle = "Flat"
$form.Controls.Add($btnDeploy)

$btnCopyCb = New-Object System.Windows.Forms.Button
$btnCopyCb.Text = "复制回调网址"
$btnCopyCb.Enabled = $false
$btnCopyCb.Location = New-Object System.Drawing.Point(434, 468)
$btnCopyCb.Size = New-Object System.Drawing.Size(200, 40)
$btnCopyCb.BackColor = [System.Drawing.Color]::FromArgb(51, 65, 85)
$btnCopyCb.ForeColor = [System.Drawing.Color]::White
$btnCopyCb.FlatStyle = "Flat"
$form.Controls.Add($btnCopyCb)

$tbLog = New-Object System.Windows.Forms.TextBox
$tbLog.Multiline = $true
$tbLog.ScrollBars = "Vertical"
$tbLog.ReadOnly = $true
$tbLog.Location = New-Object System.Drawing.Point(24, 520)
$tbLog.Size = New-Object System.Drawing.Size(610, 138)
$tbLog.BackColor = [System.Drawing.Color]::FromArgb(9, 14, 26)
$tbLog.ForeColor = [System.Drawing.Color]::FromArgb(134, 239, 172)
$tbLog.BorderStyle = "FixedSingle"
$tbLog.Text = "准备就绪：填写上方信息后点击「⚡ 开始一键全自动创建存储并上线」。"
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
        [System.Windows.Forms.MessageBox]::Show("已复制到剪贴板：`n$($script:FinalCallbackUrl)`n`n请粘贴到 Patreon 开发者页面的 Redirect URIs 中！", "复制成功", "OK", "Information") | Out-Null
    }
})

$btnDeploy.Add_Click({
    $cfToken = $tbCfToken.Text.Trim()
    $workerName = ($tbWorkerName.Text.Trim().ToLower() -replace "[^a-z0-9-]", "").Trim("-")
    $customDom = ($tbCustomDomain.Text.Trim().ToLower() -replace "^https?://", "").TrimEnd("/")
    $pClientId = $tbClientId.Text.Trim()
    $pClientSec = $tbClientSecret.Text.Trim()
    $cEmail = $tbCreatorEmail.Text.Trim()

    if (-not $cfToken -or -not $workerName -or -not $pClientId -or -not $pClientSec -or -not $cEmail) {
        [System.Windows.Forms.MessageBox]::Show("请把必填项（1、2、4、5、6）填写完整！", "提示", "OK", "Warning") | Out-Null
        return
    }

    $btnDeploy.Enabled = $false
    $tbLog.Text = ">>> 开始执行自动化配置..."
    try {
        # Step 1: Discover Account ID
        Write-GuiLog "[1/5] 正在验证 Cloudflare 账号权限..."
        $accResp = Invoke-CfApi -Token $cfToken -Method "GET" -PathUri "/accounts"
        if (-not $accResp.result -or $accResp.result.Count -eq 0) {
            throw "未读取到任何 Cloudflare 账号，请检查 API Token 是否正确！"
        }
        $accountId = $accResp.result[0].id
        Write-GuiLog "已识别 Cloudflare Account ID: $accountId"

        # Step 2: Ensure KV Namespace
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

        # Step 3: Ensure R2 Bucket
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
            throw "检测到您的 Cloudflare 账号尚未激活免费 R2 网盘！`n`n已自动为您在浏览器弹开 R2 开通页面，请点击页面上的蓝色开通按钮激活 10GB 免费额度后，回来再点一次开始即可！"
        }

        # Step 4: Upload Worker + Bindings + Encrypted Secrets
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

        # Step 5: Enable workers.dev subdomain & Optional Custom Domain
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

        $script:FinalCallbackUrl = "$baseOrigin/auth/callback"
        $adminUrl = "$baseOrigin/admin"
        $btnCopyCb.Enabled = $true
        $copiedOk = Set-SafeClipboard $script:FinalCallbackUrl
        $copyHint = if ($copiedOk) { "已自动复制到剪贴板！" } else { "请点击窗口右侧「复制回调网址」按钮复制！" }
        Write-GuiLog "√ 全部配置完成！回调地址: $($script:FinalCallbackUrl)"

        $ans = [System.Windows.Forms.MessageBox]::Show(
            "一键配置成功！`n`n1. 您的专属 Patreon 回调网址（$copyHint）：`n$($script:FinalCallbackUrl)`n[注意] 请务必先将此网址粘贴进 Patreon 开发者后台的 Redirect URIs 并保存！`n`n2. 您的创作者管理后台：`n$adminUrl`n`n是否立即在浏览器中打开管理后台？",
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
    }
})

[void]$form.ShowDialog()
