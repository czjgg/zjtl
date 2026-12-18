# 走江踏浪推演工具

本地打开 index.html。规则测试用 Node.js 18 以上运行 `node --test engine.test.cjs`。浏览器测试另需 Playwright 和 Edge，执行 `node check.cjs`。

## Windows 首次推送

在 https://github.com/new 建空仓库 zjtl，不初始化 README、许可证或 .gitignore。私有仓库可配只读部署密钥。

```powershell
cd D:\exws
powershell -NoProfile -File .\push.ps1 https://github.com/czjgg/zjtl.git
```

也可直接运行 git remote add origin 和 git push -u origin main。首次推送按 Git Credential Manager 提示登录。脚本只推送已提交内容。

## Windows 一键提交并发布

本机配好 SSH 免密登录和服务器远程后，一条命令完成提交、推送 GitHub、同步服务器和发布：

```powershell
cd D:\exws
powershell -NoProfile -ExecutionPolicy Bypass -File .\deploy.ps1 "更新说明"
```

不带说明时自动使用当前时间戳。没有改动时只推送并重新发布。首次配置：

```powershell
git remote add deploy zjtl:/home/zjtl/repo
ssh zjtl 'cd /home/zjtl/repo && git config receive.denyCurrentBranch updateInstead'
```

`zjtl` 是 `~/.ssh/config` 中指向 `lighthouse@服务器IP` 的主机别名。脚本不会在服务器执行 `git fetch`，不受服务器访问 GitHub 波动影响。

## 腾讯云首次部署

适用标准 systemd + Nginx，配置目录 /etc/nginx/conf.d，默认独立 HTTP 端口 8088。请先确认该端口未使用。宝塔或自定义 Nginx 请只用发布脚本并在现有面板中配置网站根目录。未安装 Nginx 时安装系统包可能同时启用默认 80 端口站点。

```bash
# 用 lighthouse 登录。若缺少 Git 和 curl，按系统安装
# Debian/Ubuntu: sudo apt-get update && sudo apt-get install -y git curl
# RHEL 系: sudo dnf install -y git curl
sudo chown "$USER" /home/zjtl
cd /home/zjtl
git clone https://github.com/czjgg/zjtl.git repo
cd repo
bash deploy/setup.sh 8088
```

私有仓库可先在服务器用 ssh-keygen -t ed25519 -f ~/.ssh/zjtl 生成专用密钥，只把 zjtl.pub 加入 GitHub 仓库 Settings → Deploy keys，不勾写权限。将上面的 clone 命令替换为

```bash
git clone -c core.sshCommand="ssh -i $HOME/.ssh/zjtl -o IdentitiesOnly=yes" git@github.com:czjgg/zjtl.git repo
```

在腾讯云轻量应用服务器防火墙和系统防火墙中按需放行 TCP 8088。群友访问 http://服务器公网IP:8088/ 。该链接公开可访问，不包含登录或 HTTPS。站点目录 /var/www/zjtl 只放打包后的 index.html。Nginx 按来源 IP 限流（平均 5 次/秒、突发 20、并发 8），只允许 GET/HEAD，其余路径直接断开连接；如需抵御分布式流量，仍需 CDN 或防火墙。安装脚本成功前会在本机检查页面。若系统使用 SELinux 或自行配置 Nginx，按日志检查端口与目录访问权限。

## 更新

本地确认 git status，提交需要发布的文件，再运行 git push。服务器运行

```bash
bash /home/zjtl/repo/update.sh
```

更新只允许快进到 origin 的 main。不要在服务器直接修改跟踪文件。若有 Node.js 18+，发布前自动跑规则测试。失败时保留之前的网页，修复后再运行更新。网址不变，已打开页面的玩家需刷新，刷新前先保存局面截图。

