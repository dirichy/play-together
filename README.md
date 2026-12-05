# 一起玩 · Play Together

适合朋友聚会的网页小游戏与桌游道具。当前收录：

- **[脑洞量表（Top Ten）](topten/README.md)**：3～10 人，一部手机传阅，1,200 道题，支持玩家颜色、触摸排序、队长参与、跳题和不限轮次的合作计分。
- **[谍报风云（Decrypto）](decrypto/README.md)**：每队两台手机，独立的密码机与情报记录板。747 个去重中文词（采用 ZinkLu 词库）、可选换词点数、秘密密码、双方情报表、回合补录纠错及手动计分。

- **[冒牌艺术家](fakeartist/README.md)**：4～10 人，一部手机秘密发词、轮流添画两轮，讨论指认不知道词语的冒牌者。

打开 [看一局怎么玩](demos/) 可在手机上观看四款游戏的主线自动演示，支持暂停、回看、跳步和调速，不影响本机游戏存档。实现与验证见 [演示播放器说明](demos/README.md)。

网站为纯静态 HTML / CSS / JavaScript，无需账号、API Key、数据库或常驻应用后端。GitHub Pages 和自有服务器使用同一份部署产物。

## 本地试玩

在仓库根目录运行（需要 Python 3.9 或更新版本）：

```sh
python3 scripts/build.py
python3 scripts/check_site.py
python3 -m http.server 8000 --directory dist
```

打开 <http://localhost:8000/>，选择要使用的游戏或工具。手机与电脑处于同一网络时，可通过 `http://电脑的局域网IP:8000/` 访问，需允许对应端口。停止预览按 `Ctrl+C`。

也可以直接用浏览器打开 `topten/index.html` 或 `decrypto/index.html`。

## 部署到 GitHub Pages

仓库名推荐 `play-together`。如果已安装并登录 GitHub CLI，可以直接运行：

```sh
bash scripts/publish-github.sh
```

脚本会先验证代码和静态文件，再用 `gh` 在当前登录的 GitHub 账号下创建公开仓库、提交并推送到 `main`、开启 GitHub Pages，并触发自动部署。运行完成会显示仓库、Actions 和站点地址。首次使用 GitHub CLI 时先执行 `gh auth login`；若是令牌权限不足，请按 `gh` 返回的错误补齐仓库、工作流或 Pages 权限。

若同名仓库已被其他项目占用，可指定另一个名称，例如 `bash scripts/publish-github.sh play-together-games`。脚本不会自动覆盖已有的无关联仓库或改写其他 origin。

也可以手动配置：

1. 将本目录的代码推送到你的 GitHub 仓库，使用 `main` 或 `master` 分支。
2. 在仓库 **Settings → Pages → Build and deployment → Source** 选择 **GitHub Actions**。
3. 打开 **Actions → Deploy games to GitHub Pages → Run workflow**，选择发布分支运行。如果首次推送时还没有开启 Pages，设置完成后重新运行即可。
4. 工作流成功后，访问部署任务显示的地址。项目仓库通常为 `https://用户名.github.io/仓库名/`，脑洞量表位于该地址下的 `topten/`，谍报风云位于 `decrypto/`。

之后推送到 `main` 或 `master` 会自动测试、打包并发布。构建会按文件内容为脚本和样式添加版本参数，内容变化后使用新资源地址，避免复用旧资源缓存。已打开的页面需要重新加载才能使用新版本。使用其他分支时，修改 `.github/workflows/pages.yml` 中的 `push.branches`。发布地址也可在 **Settings → Pages** 查看。

工作流只上传 `dist/`，不会发布开发参考目录、题库源 CSV、测试或部署配置。不需要手动提交 `dist/`，不需要设置 API Key。

工作流采用 [GitHub 官方静态站点示例](https://github.com/actions/starter-workflows/blob/main/pages/static.yml) 中的 Pages 发布流程。

## 部署到自己的服务器：Docker

服务器安装 Docker 与 Compose 插件后，将仓库拉取或上传到服务器，在仓库根目录运行：

```sh
docker compose up -d --build
```

访问 `http://服务器IP:8080/`，脑洞量表在 `/topten/`。按服务器防火墙或云平台安全组设置放行该端口。镜像在构建阶段自行生成静态文件，服务器宿主机无需安装 Python 或 Node.js。

如需使用其他端口：

```sh
GAMES_PORT=9000 docker compose up -d --build
```

端口改为 `http://服务器IP:9000/`。容器默认使用 Nginx 提供文件，自动重启，未配置 HTTPS；已有域名或反向代理时，把流量转发到这个端口，TLS 在现有代理上配置。

更新代码后再次运行 `docker compose up -d --build` 即可。查看日志和停止服务：

```sh
docker compose logs --tail=100 games
docker compose down
```

## 部署到自己的服务器：已有 Nginx

也可以只上传静态产物，无需 Docker。先在本机或服务器构建：

```sh
python3 scripts/build.py
python3 scripts/check_site.py
```

将 `dist/` **里面的内容**放到网站根目录。例如，代码已经在服务器时：

```sh
sudo install -d -m 755 /var/www/games
sudo cp -a dist/. /var/www/games/
```

参考 `deploy/nginx-host.conf`，将 `games.example.com` 改为你的域名，再把这个 `server` 块加入现有 Nginx 配置。示例网站目录是 `/var/www/games`，使用 HTTP 80 端口；HTTPS 沿用服务器现有方式设置。应用配置前检查并重载：

```sh
sudo nginx -t
sudo systemctl reload nginx
```

部署在已有网站的 `/games/` 子路径也可以：将 `dist/` 的内容复制到该网站根目录的 `games/` 子目录，并在对应 `server` 中配置：

```nginx
location /games/ {
    index index.html;
    try_files $uri $uri/ =404;
}
```

这里使用现有 `server` 的 `root`，不需要增加 `alias`。页面与资源均使用相对路径，支持域名根路径、GitHub 仓库路径和多级子路径。不要把整个源码仓库直接当作服务器的网站根目录；发布 `dist/` 即可。

## 保存与更新

谍报风云的密码本、历史情报、猜测、分数和草稿保存在本机，重新进入可以继续使用；秘密密码始终默认隐藏。密码机和记录板独立重置，均需要确认。详见 [谍报风云说明](decrypto/README.md)。

以下为脑洞量表的保存方式：

玩家名单、颜色和题库选择保存在当前浏览器的 `localStorage`，不同域名、浏览器和设备之间不会自动同步。离开游戏页面、刷新、返回主页后重新进入，都会重新开始；数字、轮次和成绩不存档。临时切换 App 或标签页时只隐藏数字。

更新静态文件通常不会清除玩家设置。自有 Nginx 配置使用 `no-cache`，浏览器会在访问时检查文件更新；GitHub Pages 的缓存由平台控制。

## 目录与开发

```text
index.html                  小游戏首页
assets/                     首页样式
topten/                     脑洞量表与测试
decrypto/                   谍报风云密码机、记录板与测试
codenames/                  行动代号词阵、身份图与测试
fakeartist/                 冒牌艺术家发词、画布与测试
lib/                        通用随机、洗牌、日期局号与状态取值
data/                       按内容类型整理的共享题库、词库与目录
data/sources/               原始来源与许可（不发布）
scripts/build.py            将允许发布的文件打包到 dist/
scripts/check_site.py       检查发布范围与不同路径下的资源引用
.github/workflows/pages.yml GitHub Pages 自动发布
Dockerfile / compose.yaml   Docker 部署
deploy/                     Nginx 配置
docs/                       玩法演示与操作测试约定
demos/                      手机自动演示播放器与主线操作
.dev/                       开发参考（不提交、不发布）
```

通用基础能力见 [共享库](lib/README.md)，随机算法、日期局号和基于状态的单次取值由游戏共同使用。

题库与词库独立于游戏，类型、格式、来源与复用方式见 [共享数据目录](data/README.md)。游戏按类型选用数据，不复制题库。

玩法说明与用户操作测试按 [玩法演示与操作测试约定](docs/game-demos.md) 编排：一份剧本描述真实玩家操作、可见结果、旁白与检查点，自动化和演示沿用同一条主线。四款游戏各自维护完整剧本，包含教学主线与补充短场景，入口见该文档中的剧本索引。

新增游戏时，在首页增加入口，并将游戏资源加入 `scripts/build.py` 的 `PUBLIC_FILES`。构建采用明确的文件列表，避免把参考仓库或本机文件发布出去。

验证：

```sh
node --check topten/app.js
node --test lib/*.test.cjs data/*.test.cjs topten/*.test.cjs decrypto/*.test.cjs codenames/*.test.cjs fakeartist/*.test.cjs demos/*.test.cjs
python3 scripts/build.py
python3 scripts/check_site.py
```

打包脚本会重新生成 `dist/`，不要把手写文件存进该目录。完整玩法见 [脑洞量表说明](topten/README.md)。
