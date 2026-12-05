# 通用基础库

只放游戏无关的能力，不存词库、各游戏的玩家名单、轮次或界面状态。浏览器按顺序加载 `lib/sha256.js`、`lib/random.js`，得到 `PartyRandom`；Node 使用 `require('./random.js')`。无需安装依赖。

**所有哈希、取值、洗牌接口都是同步的**，不返回 Promise。SHA-256 为本地纯 JavaScript 实现，按 FIPS 180-4 计算 UTF-8 文本，不依赖异步 Web Crypto 或 HTTPS。仅 `secureInt` 随机源使用 Web Crypto 的同步 `getRandomValues`。

## 日期局号与状态单次取值

```js
const R = window.PartyRandom;
const date = R.localDate();       // 本地日期 YYYY-MM-DD，不是 UTC 日期
const offset = 0;                 // 第二组改为 1
const session = R.dailySeed(date, offset); // 例如 2026-12-05#0
const index = R.dailyIndex(date, offset, {
  board: ['银行', '钢琴'],
  target: 0
}, 100, 'my-game:replace'); // 0～99 的确定性索引
```

`dailyIndex(date, offset, state, count, domain)` 在库内组合日期局号与 JSON 状态，再调用 `stateIndex(state, count, domain)`。对象键稳定排序，数组保留顺序，然后用 SHA-256 哈希。输出按大端读取为 32 位整数，以拒绝采样映射到目标范围；一块摘要耗尽则用内部编号生成下一块。内部编号不是玩家需保存的随机序列位置。

它没有外部可变状态，不受调用次数影响。支持字符串、有限数字、布尔值、null、数组和普通对象；循环引用、undefined、函数、Date 对象等报错。日期需真实有效，偏移需非负安全整数。`domain` 用游戏和操作名称隔离用途。相同输入必得相同索引；不同输入可能得到同一索引，因为输出范围有限。日期和状态公开时结果可计算，不提供防作弊权限控制。

## SHA-256 与随机序列

```js
R.sha256('银行');                  // 同步返回 32 字节 Uint8Array
const random = R.create('任意 JSON 种子');
random.uint32();                  // 0～2^32-1
random.float();                   // [0, 1)
random.int(24);                   // 0～23，拒绝采样
const daily = R.dailyRandom('2026-12-05', 0, 'my-game:layout');
const shuffled = R.shuffle(items, daily.int);
```

SHA-256 序列根据种子与内部块编号生成摘要，缓存其中的 8 个 32 位数。同种子、同调用顺序可复现。初始局面适合使用该序列，局内无状态操作使用 `dailyIndex`。`shuffle` 使用 Fisher–Yates，不修改原数组，第二个参数接收范围上限、返回整数索引。

`secureInt(count)` 从同步 Web Crypto 获取不可复现的随机值，默认 `shuffle(items)` 使用该随机源。用于秘密抽码等无需种子的操作，支持 1～2^32 并拒绝偏差尾部。谍报风云使用该接口；脑洞量表通过共享洗牌逻辑保留其原有随机来源。

## 验证

测试：`node lib/random.test.cjs`。覆盖 SHA-256 标准向量、对照 Node 原生摘要、UTF-8/补位边界、固定序列、无状态取值、日期偏移、拒绝采样与无浏览器 crypto 环境。只有同步 SHA-256 这一套哈希实现。

## 对局链接

`session-link.js` 独立提供 `PartyLink.create(baseUrl, gameId, dataString)`、`read(location.hash, gameId)` 和 `clear(url)`，Node 可直接 require。数据放在 URL 的 `#game=…&data=…` 中，保留域名、子路径和查询参数，不向服务器上传局号。生成与解析不依赖随机库。游戏负责验证数据及决定打开后的用途。成功载入后移除 hash，让后续刷新遵循本机状态，避免旧链接覆盖已经推进的局。复制文本仍是备用入口。

## 危险操作确认

`confirm.js` 提供同步的 `PartyConfirm.attach({dialog, title, message, accept, cancel})`。传入页面自己的 DOM 元素，游戏自行决定样式；返回 `show({title, message, onConfirm, confirmLabel, cancelLabel})` 和 `dismiss()`，不返回 Promise。

只有点确认才执行一次回调。取消、Esc、关闭或主动 dismiss 都清除待执行操作；重新打开会替换旧回调，默认焦点放在取消按钮。文字通过 textContent 写入。适用于揭晓全部数字、切换身份视角、重开等低频危险操作，不用于每次普通点击。

行动代号和脑洞量表已复用。测试：`node lib/confirm.test.cjs`。

## 玩家设置与秘密传阅

`players.js` 提供 `PartyPlayers`：共享十种玩家颜色、`normalizeColors(count, preferred)`、默认名字 `name(names,id)`、颜色样式 `colorStyle(colors,id)`、名字与颜色字段 `fields(names,colors)`、增减玩家 `resize(names,colors,count)`、颜色互换 `chooseColor(colors,id,chosen)` 和 `attachColorPicker(...)`。后者接收游戏自己的弹窗元素、`getPlayers()` 和 `onChange(colors)`，返回 `show(id)`。配套 `players.css` 提供字段与选色按钮样式，游戏可以覆盖尺寸。游戏负责人数限制、名单验证和各自存储；公共模块不持有全局名单。脑洞量表与冒牌艺术家共同使用。

`secret.js` 提供 `PartySecret.attach(container, {enabled, onReveal, onRelease, onCancel})`。容器内使用 `[data-hold-secret]` 标记按钮，支持主指针和空格/Enter；正常松手才调用 `onRelease`，滑出、失焦、取消、切后台、离页调用 `onCancel`，不会自动交给下一人。返回 `clear()` 静默清除按住状态、`cancel()` 清除并通知游戏隐藏。只保存当前手势，不持有秘密内容或玩家序号。游戏负责固定卡片与按钮尺寸、显示/隐藏秘密和前后玩家导航；同一套交互可用于发数字、发词，也能用于每人一台模式的反复查看。

相关测试：`node --test lib/players.test.cjs lib/secret.test.cjs topten/app.test.cjs`。
