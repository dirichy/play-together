# 共享题库与词库

按内容类型整理，不归属于某一个游戏。先看 `catalog.js` 的类型、格式和标签，再决定游戏需要哪些包；文件路径均相对本目录。

| 类型 ID | 内容 | 数量 | 格式 |
| --- | --- | ---: | --- |
| `scale/general` | 普通量表题 | 400 | `scale-prompt` |
| `scale/acting` | 台词表演量表题 | 230 | `scale-prompt` |
| `scale/adult` | 欲语还休，含成人与私密话题 | 270 | `scale-prompt` |
| `scale/improv` | 大喜利、即兴创作量表题 | 300 | `scale-prompt` |
| `words/common-zh` | 常用中文联想词 | 747 | `word` |
| `words/drawing-zh` | 就是多，简体中文绘画词 | 1267 | `word` |

量表题格式为 `{id, category, text, low, high}`。`low`、`high` 是回答的两端描述，适合程度排序、表演等玩法；若另一游戏只需要题干，可读取 `text`，不要在共享数据里存放游戏状态。原始中文分类与题号保持不变。

词语格式为字符串，例如 `"银行"`。适合联想、描述等玩法；绘画游戏可按需筛选，不保证每个抽象词都适合绘画。上游没有语义分类，当前不擅自将词分成动物、物品等类别；以后可添加对应类型或标签。

## 游戏如何复用

先加载目录，再加载所需数据包，最后加载游戏脚本，均可使用 `defer`，不依赖服务器或网络 API：

```html
<script src="../data/catalog.js" defer></script>
<script src="../data/words/common-zh.js" defer></script>
<script src="game.js" defer></script>
```

```js
const words = window.PartyData.select(['words/common-zh']);
// catalog 可按 format、tags、adult 检索适合的类型，但不会自动下载数据包。
const availableTypes = window.PartyData.catalog.filter(type => type.format === 'word');
```

`select` 合并已加载类型，重复选择同一类型只合并一次；未加载的类型会报错。将返回的条目视为只读；游戏需要附加分组、随机顺序等属性时自行复制/转换，不修改共享条目。Node 可直接 `require` 数据包，返回相同格式的数组。

脑洞量表选择四类量表题。行动代号和谍报风云共用中文联想词，谍报风云在游戏内将词语转换为发牌所需的对象。冒牌艺术家使用简体中文绘画词。

## 来源与更新

- `sources/scale-prompts/original.csv`：仓库原有 1200 道题，保留原文件字节。原始作者及许可尚未确认，迁移目录不代表获得额外转载授权。
- `sources/zinklu/words.txt`：ZinkLu 词库固定版本，原文与 MIT 许可见同目录 `LICENSE.txt`，具体链接在目录元数据中。只去英文注释、整理空白、按中文去重；发布的词语包内保留完整许可。
- `words/drawing-zh.js` 保留 lsp 提供的 1267 个词及其顺序，去掉了原文件的介绍、联系方式和空白。经作者同意使用，词语包和游戏页面均标注来源。[Steam 创意工坊《就是多》](https://steamcommunity.com/sharedfiles/filedetails/?id=2499017147)

新增类型时创建独立包，并在 `catalog.js` 登记 ID、格式、标签、数量、来源和许可。新增游戏只引用合适类型，避免复制整份数据。新增运行时文件需加入 `scripts/build.py` 发布清单；Docker 的数据复制规则按目录提供。原始来源、说明、测试不发布到站点。

检查：`node --test lib/*.test.cjs data/*.test.cjs topten/*.test.cjs decrypto/*.test.cjs codenames/*.test.cjs fakeartist/*.test.cjs`，再运行构建与站点检查。
