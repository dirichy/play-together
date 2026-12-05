#!/usr/bin/env bash
# Create/update the public repository and enable Actions-based GitHub Pages using gh.
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."

repo_name="${1:-play-together}"
if [[ ! "$repo_name" =~ ^[a-zA-Z0-9][a-zA-Z0-9._-]*$ ]]; then
    echo '仓库名只能包含字母、数字、点、下划线和短横线。' >&2
    exit 1
fi
for program in gh git python3 node; do
    if ! command -v "$program" >/dev/null; then
        echo "缺少命令：$program" >&2
        exit 1
    fi
done

node --check topten/app.js
node --check decrypto/core.js
node --check decrypto/machine.js
node --check decrypto/board.js
node --test lib/*.test.cjs data/*.test.cjs topten/*.test.cjs decrypto/*.test.cjs codenames/*.test.cjs fakeartist/*.test.cjs demos/*.test.cjs
python3 scripts/build.py
python3 scripts/check_site.py

# Verify network and authentication before changing Git metadata or creating anything.
owner="$(gh api --hostname github.com user --jq .login)"
repository="$owner/$repo_name"
repository_url="https://github.com/$repository"

if git rev-parse --show-toplevel >/dev/null 2>&1; then
    if [[ "$(git rev-parse --show-toplevel)" != "$(pwd -P)" ]]; then
        echo '当前目录属于上级 Git 仓库，停止发布以免提交其他项目。' >&2
        exit 1
    fi
    if [[ "$(git branch --show-current)" != main ]]; then
        echo '请先切换到准备发布的 main 分支，再运行此脚本。' >&2
        exit 1
    fi
else
    git init -b main
fi

origin_url="$(git remote get-url origin 2>/dev/null || true)"
if [[ -n "$origin_url" && "$origin_url" != "$repository_url" && "$origin_url" != "$repository_url.git" && "$origin_url" != "git@github.com:$repository.git" ]]; then
    echo "origin 指向其他仓库，停止发布：$origin_url" >&2
    exit 1
fi
if ! git diff --cached --quiet; then
    echo '已有暂存修改，请先处理这些修改，再运行发布脚本。' >&2
    exit 1
fi

gh_error="$(mktemp)"
trap 'rm -f -- "$gh_error"' EXIT
if gh api --hostname github.com "repos/$repository" --jq .full_name >/dev/null 2>"$gh_error"; then
    if [[ -z "$origin_url" ]]; then
        echo "仓库 $repository 已存在，但本地没有对应 origin。请换一个仓库名，避免覆盖其他项目。" >&2
        exit 1
    fi
else
    if ! grep -q 'HTTP 404' "$gh_error"; then
        cat "$gh_error" >&2
        exit 1
    fi
    gh repo create "$repository" --public --description '一起玩 · Play Together — 适合朋友聚会的网页小游戏，支持 GitHub Pages 和自有服务器部署。'
fi
if [[ -z "$origin_url" ]]; then
    git remote add origin "$repository_url.git"
fi

# Explicit project paths keep local references, credentials and build output out of Git.
git add -u -- topten decrypto
# Stage the legacy source deletion only while it is still tracked (migration).
if git ls-files --error-unmatch topten.csv >/dev/null 2>&1; then
    git add -u -- topten.csv
fi
git add -- .gitignore .dockerignore .github/workflows/pages.yml README.md index.html assets/home.css \
    Dockerfile compose.yaml deploy/nginx.conf deploy/nginx-host.conf \
    scripts/build.py scripts/check_site.py scripts/publish-github.sh scripts/check_demos_browser.cjs \
    docs demos lib codenames fakeartist data topten/demo.md decrypto/demo.md topten/index.html topten/style.css \
    topten/app.js topten/game.js topten/dom.js topten/sort.js topten/README.md \
    topten/game.test.cjs topten/dom.test.cjs topten/app.test.cjs \
    topten/test-support/node.cjs topten/test-support/browser.cjs \
    decrypto/index.html decrypto/machine.html decrypto/board.html decrypto/style.css \
    decrypto/core.js decrypto/machine.js decrypto/board.js \
    decrypto/README.md decrypto/core.test.cjs decrypto/ui.test.cjs decrypto/test-support/browser.cjs
if ! git diff --cached --quiet; then
    git commit -m 'Publish Play Together party games'
fi
git -c credential.helper= -c 'credential.helper=!gh auth git-credential' push --set-upstream origin main

pages_endpoint="repos/$repository/pages"
if gh api --hostname github.com "$pages_endpoint" >/dev/null 2>"$gh_error"; then
    gh api --hostname github.com --method PUT "$pages_endpoint" -f build_type=workflow >/dev/null
else
    if ! grep -q 'HTTP 404' "$gh_error"; then
        cat "$gh_error" >&2
        exit 1
    fi
    gh api --hostname github.com --method POST "$pages_endpoint" -f build_type=workflow >/dev/null
fi
# Explicitly dispatch after enabling Pages, even if the initial push ran before setup.
gh workflow run pages.yml --repo "$repository" --ref main

echo "仓库：$repository_url"
echo "自动部署已触发：$repository_url/actions/workflows/pages.yml"
echo '部署完成后，站点地址为：'
gh api --hostname github.com "$pages_endpoint" --jq .html_url
