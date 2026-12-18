#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
if [[ $(git branch --show-current) != main || -n $(git status --porcelain --untracked-files=no) ]]; then
  echo "需要干净的 main 分支，请检查 git status" >&2
  exit 1
fi
if command -v flock >/dev/null; then
  exec 9>.git/zjtl.lock
  flock -n 9 || { echo "已有更新任务"; exit 1; }
fi
git fetch origin refs/heads/main
git merge --ff-only FETCH_HEAD
[[ $(git rev-parse HEAD) == $(git rev-parse FETCH_HEAD) ]] || { echo "本地有未推送提交，取消发布"; exit 1; }
bash deploy/publish.sh

