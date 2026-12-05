# 手机自动演示

入口为 `demos/?game=fakeartist`，也可选择 `topten`、`decrypto`、`codenames`。大厅和各游戏页面有“看一局”入口。

播放器在实际游戏页面中自动填写、点击、按住查看、画线和切换设备，旁白显示在画面下方。默认隐藏播放控件，点击画面或旁白任意位置立即暂停并打开悬浮菜单，点击不会传给游戏。菜单支持继续、上一步、下一步、指定步骤、重播、切换游戏和 0.75～2 倍速度。继续时关闭菜单，重演未完成的当前步骤；暂停或切后台都会隐藏秘密，避免继续时漏过交接。旁白先留阅读时间，秘密信息至少展示约三秒，题目和确认提示另留阅读时间。画面中的橙色指针提示正在操作的位置。

当前覆盖四款游戏的教学主线；脑洞量表为一部手机传阅模式，多手机 B 主线和各游戏补充场景的接入状态见各自 `demo.md`。

## 剧本与实现

- `<游戏>/demo.md` 是标题、旁白和预期行为的来源，每步有稳定编号。
- `scripts/build.py` 从剧本主线提取步骤标题与旁白，生成 `demos/narration.js`；生成文件不提交，不发布 Markdown 原文、开发说明和测试资料。
- `scenarios.js` 按编号实现操作和检查点，不重复维护旁白。自然语言动作需要对应为一次明确的界面操作实现；调整交互时同步剧本和动作。
- `player.js` 调度操作、指针提示和阅读停顿。跳步与回退通过新建临时页面、快速重放前面的同一套操作恢复状态。
- `frame.js` 提供注入演示 iframe 的初始化函数：成功安装临时环境后才加载游戏脚本，提供独立的临时 localStorage、sessionStorage、固定随机输入和合成指针捕获。游戏仍运行自己的发牌、事件处理、绘画、归档和计分逻辑；普通游戏页面不加载演示适配。

每个模拟设备使用自己的 iframe 与内存存储，互不共享，也不写入玩家的真实存档。多设备视角按场景切换显示；密码机和队长图的标签说明该由谁查看。正式游戏保持原有随机方式，无需增加日期局号或演示存档格式。

播放会自动加载所需静态资源，不下载视频，不使用账号或后台服务。GitHub Pages 和自有服务器使用同一份构建产物；开发时先构建再预览。直接用 `file://` 打开未构建的源码不作为播放器的运行入口。

## 验证

规则与隔离检查已纳入 GitHub Actions：

```sh
node --test lib/*.test.cjs data/*.test.cjs topten/*.test.cjs decrypto/*.test.cjs codenames/*.test.cjs fakeartist/*.test.cjs demos/*.test.cjs
python3 scripts/build.py
python3 scripts/check_site.py
```

真实浏览器回放检查需要 Node.js 22 或更新版本及本机 Chromium。分别启动静态服务器和无界面浏览器，再执行检查：

```sh
python3 -m http.server 8765 --bind 127.0.0.1 --directory dist
```

```sh
chromium --headless --disable-gpu --no-first-run --no-default-browser-check --remote-debugging-port=9229 --user-data-dir=/tmp/play-together-demo-browser about:blank
```

```sh
node scripts/check_demos_browser.cjs http://127.0.0.1:8765 http://127.0.0.1:9229
```

该检查创建独立的临时浏览器上下文，执行四款主线的相同操作和断言，快速恢复到各终点，再检查前后跳步、实际带停顿播放中的暂停/继续、模拟切后台恢复与 320～768 像素宽度。用预先写入的示例存档验证演示前后正式存储没有变化，并模拟隔离初始化失败，确认游戏脚本未启动、正式存储未被触碰，截图保存在系统临时目录。回放中的合成事件用于验证教程；真实触摸、浏览器工具栏变化与系统后台切换仍需实体手机实测。

发生断言或资源错误时，播放器停止该段并提示重播；具体诊断留在浏览器控制台，玩家可以直接返回游戏自己玩。
