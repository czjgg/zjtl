param(
    [string]$Message = '',
    [string]$SshHost = 'zjtl',
    [string]$SiteUrl = 'http://43.136.78.202:8088/'
)
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot

$branch = (git branch --show-current).Trim()
if ($LASTEXITCODE -or $branch -ne 'main') { throw 'Must be on main branch' }

$changes = git status --porcelain
if ($changes) {
    if (-not $Message) { $Message = 'Update ' + (Get-Date -Format 'yyyy-MM-dd HH:mm') }
    git add -A
    if ($LASTEXITCODE) { throw 'git add failed' }
    git commit -m $Message
    if ($LASTEXITCODE) { throw 'git commit failed' }
    Write-Host "Committed: $Message"
} else {
    Write-Host 'No local changes to commit.'
}

git push origin main
if ($LASTEXITCODE) { throw 'git push origin failed' }

git push deploy main
if ($LASTEXITCODE) { throw 'git push deploy failed' }

ssh $SshHost 'cd /home/zjtl/repo && bash deploy/publish.sh'
if ($LASTEXITCODE) { throw 'remote publish failed' }

$local = (git rev-parse --short HEAD).Trim()
$remote = (ssh $SshHost 'cd /home/zjtl/repo && git rev-parse --short HEAD').Trim()
if ($LASTEXITCODE -or $remote -ne $local) { throw "Server HEAD mismatch: local=$local server=$remote" }
Write-Host "Deployed $local -> $SiteUrl"
