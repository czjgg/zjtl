#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
dest=${ZJTL_WEBROOT:-/var/www/zjtl}
[[ -d "$dest" && -w "$dest" ]] || { echo "请先运行 bash deploy/setup.sh"; exit 1; }
if command -v node >/dev/null && node -e 'process.exit(+process.versions.node.split(".")[0]>=18?0:1)'; then
  node --check ui.js
  node --check capture.js
  node --test engine.test.cjs
fi
# 把脚本内联到同一个 HTML，最后再原子替换，避免浏览器混用两版文件。
tmp=$(mktemp "$dest/.build.XXXXXXXX")
trap 'rm -f -- "$tmp"' EXIT
marker='<script src="engine.js"></script><script src="solver.js"></script><script src="ui.js"></script><script src="capture.js"></script></html>'
[[ $(tail -n 1 index.html) == "$marker" ]] || { echo '页面入口变更，请检查打包脚本'; exit 1; }
{
  sed '$d' index.html
  echo '<script>window.ReefBundled=true</script>'
  for file in engine.js solver.js ui.js capture.js; do
    [[ -s "$file" ]] || exit 1
    echo '<script>'
    cat "$file"
    printf '\n</script>\n'
  done
  echo "</html><!-- $(git rev-parse --short HEAD) -->"
} > "$tmp"
chmod 644 "$tmp"
mv -f "$tmp" "$dest/index.html"
echo "已发布 $(git rev-parse --short HEAD) 到 $dest"

