param([string]$Repo)
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
if ($Repo) {
    if ($Repo -notmatch '^https://github\.com/[a-zA-Z0-9-]+/[a-zA-Z0-9_.-]+$') { throw 'Use https://github.com/OWNER/REPO.git' }
    if (@(git remote) -contains 'origin') {
        if ((git remote get-url origin) -ne $Repo) { throw 'Check existing origin with git remote -v' }
    } else {
        git remote add origin $Repo
        if ($LASTEXITCODE) { throw 'Cannot add origin' }
    }
}
git push -u origin main
if ($LASTEXITCODE) { throw 'Git push failed' }

