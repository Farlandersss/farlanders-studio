# Farlanders Studio P8.4.3 — 免费本地优先 AI TRPG 平台实验版

**[在线体验](https://farlandersss.github.io/farlanders-studio/)** · 点击「开始试玩：白潮灯塔」直接开始一局原创短冒险。

## 本版
- 累积 P0–P8.4.3，角色构筑、模组、规则库、战术地图、专注与反应、怪物动作及免费 GPT 手动模式。
- 试玩不需要 API Key，分支剧情和敌方局部战术由本地程序执行，不冒充 AI。
- [快速试玩指南](docs/P843_QUICKSTART.md) · [P8.4.3 实验报告](P843_REPORT.md)。
- 根目录为 GitHub Pages 部署副本，web/ 为编译及测试运行目录。发布需同步两处，旧版历史由 Git 保留。
- 构建：`npm ci`，`npm run build:all`，`npm test`。本地：`python -m http.server 8792 --directory web`。
- 发行仅附 SRD 5.2.1、原创示例与程序，不含私有 CHM。Borealis MIT/Apache 与 SRD CC BY 4.0 的声明保留；项目自有代码许可证待所有者选择。

## 历史实验记录（以下为旧版本说明，不是当前功能限制）
# Farlanders Studio P8.4.2 · 专注与反应实验

当前入口：[快速入门](docs/P842_QUICKSTART.md) · [本轮报告](P842_REPORT.md)。本包含 P8.4.1 及以前功能的累积源码与预编译 web/。未覆盖线上仓库。

# Farlanders Studio P8.4.1 · 法术运行时实验

当前入口：[快速入门](docs/P841_QUICKSTART.md) · [本轮报告](P841_REPORT.md)。完整累积工程，以此前 P8.4 为基础，不需要叠加旧 ZIP。未修改线上仓库。

# P7 VTT Bridge 实验版

[完整 P7 实验报告](docs/P7_REPORT.md)。独立本地实验，未推送 GitHub。

- 本地试用：`python -m http.server 8770 --directory web`，然后访问 http://127.0.0.1:8770/ 。
- 角色需选择种族以获得步行速度；战术地图→开始原创训练遭遇。
- 重新构建：`npm ci` → `npm run build:all` → `npm test`。
- SDK 真实消息合同测试通过，实际 Owlbear 线上房间未验收。不要直接覆盖正式站。

# P6.1 沙盒验证实验版

请先阅读 [P6 实验报告](docs/P6_REPORT.md)。此版本独立于线上 P5，尚未完成严格 TypeScript 和浏览器验收，不建议直接发布。

# Farlanders Studio P5 — 长期记忆与上下文预算

独立实验版本，继承 P0–P4 的 Borealis WASM / SRD 5.2.1、角色构筑、多战役、模组工坊、免费 AI DM 手动桥接和本地战斗资源。没有修改或推送 GitHub 仓库。

## 启动
解压后，在本目录运行：
```bash
python -m http.server 8775 --directory web
```
打开 http://localhost:8775/。已附编译 JS/WASM，无需安装模型或 API，不要直接以 file:// 打开。移动设备通过 HTTPS 或本地同设备 localhost 访问；首次完整缓存后可离线使用 Studio（外部 GPT 仍需网络、账号及额度）。

## 使用
1. 新建或导入旧战役，使用角色队伍、故事模组、战斗与资源等标签。
2. 「长期记忆」创建记忆卡：公开事实、待解谜题、主持人秘密。给卡片加 NPC / 地点 / 物品 / 阵营标签，支持公开标签共现查询；可优先固定公开卡片。私密卡不可固定，私密内容不进入公开检索。支持创建、查看、检索和删除，暂无原地编辑。
3. 输入关键词检索公开事实、记忆卡、旧战役日志、DM 回合，查看证据 ID 和片段号。长日志自动分片；日志页面仅渲染最近 100 条，完整记录仍在数据库。
4. 「AI DM」填写行动，生成请求。选择完整 Prompt 的 UTF-8 字节预算（4,000 / 8,000 / 16,000 / 32,000 / 64,000 / 128,000；默认 16,000）。生成上下文后显示实际字节数、粗略 Token 估计、来源和固定卡覆盖数量。超过核心字段预算时直接报错并要求调高，不截断必要当前状态或合法行动。
5. 复制预览给免费版 GPT，粘贴 JSON 回复，验证并确认提交。回合协议与 P3 一致，无 AI API。修改战役会使旧请求失效。
6. 经常导出 JSON；旧 schema1/2/3 档案仍可导入独立副本，新 schema3 的可选 memory 字段保留全部卡片。不建议旧版编辑 P5 档案。
7. 旧日志和已确认公共 DM 记录按原协议视为公开；主持人私密信息应写在秘密卡片/秘密事实中。完整 JSON 导出包含秘密，不要直接给 AI。

## 数据流与边界
- 本地 Web Worker 从公开白名单重建索引；中文单字/相邻双字、英数字词，BM25 词项相关性，显式标签匹配加权。时间仅作同分排序，不做语义的时间推断。
- 短期：优先最近三个 DM 回合、最多四条日志；长期：固定卡、相关证据、公开事实和待解谜题。自动上下文历史证据最低为当前最高 BM25 分数的 60%，人工搜索保留低分项。阈值可能漏掉低分但有意义的历史，可通过标签或固定公开卡补充；不自动生成摘要或确定事实真假。
- 不索引旧原档、world 原始字段、未来模组内容、不公开的事实/卡片、战斗审计（可能包含秘密 AC 等）。若用户把私密内容主动写入公开日志/行动，则程序无法语义识别或防止外发；请检查复制预览。
- 证据 ID/片段用于本机定位，不强制模型给有效引用。标签连线仅表示共现，不等于真实人物关系。索引随查询重建而非持久化；10k 日志实测已完成，极限容量（每条 10000 字、10000 张记忆卡）未压测。
- UTF-8 字节为硬上限，Token 采用 ASCII/4 + 非ASCII×1.3 的粗略估计，不是模型 tokenizer；不承诺外部额度或实时上下文容量。外部模型会使用会话历史、系统消息和生成 Token，无法由 Studio 控制。
- 保留 P4 的有限战斗规则，不新增完全自动施法/复杂战斗/多人联机；未部署、未测试实体 Safari；不使用 AI 云检索或向量 API。

## 复现
```bash
npm install
npm run build
npm test
node benchmarks/long-history.mjs
```
Playwright + Chromium：`P5_URL=http://localhost:8775/ python tests/browser_memory.py`，大存档测试 `P5_URL=http://localhost:8775/ python tests/browser_memory_large.py`。P1–P4 测试通过相应 P1_URL 至 P4_URL 指向同一服务运行。LEGACY_PRIVATE 可选指向用户自己的旧档；交付不包含私有原始数据。详细验收见 REPORT.md、logs/benchmark.json 和 docs/。Borealis 和 SRD 归属声明保留于 wasm/。

## P8 update
See [P8 quickstart](docs/P8_QUICKSTART.md) and [P8 experiment report](P8_REPORT.md). This is an isolated experimental source tree.

## P8.1 update
See [P8.1 quickstart](docs/P81_QUICKSTART.md) and [P8.1 experiment report](P81_REPORT.md). Independent PDF review lab.

## P8.2 update
See [P8.2 quickstart](docs/P82_QUICKSTART.md) and [P8.2 experiment report](P82_REPORT.md). Private rule sources and indexes are intentionally excluded.

## P8.2.1 update
See [local rule adapter and audit guide](docs/P821_QUICKSTART.md) and [experiment report](P821_REPORT.md). The browser keeps the P8.2 IndexedDB schema and can read P8.2 packs; source family is optional for legacy packs. New source indexes and source books are never bundled.

## P8.2.2 first milestone
See [full CHM audit and sharding report](P822_FULL_CHM_REPORT.md). The new private sharding CLI preserves source paths and separates large packs. The full local CHM and generated private packs are excluded.

## P8.2.3 update
See [source catalog and rule entity report](P823_REPORT.md). New categories and source filters are enabled for Xingchen-profile local imports. Older rule packs remain readable; newer packs are not supported by older builds.

## P8.2.4 update
See [DM toolkit report](P824_REPORT.md). Local Xingchen imports now separate DMG entities, inert effect candidates and reference tables. No automatically executable rules are added in this milestone.

## P8.3 update
Unified bounded rule-program runtime, integrated with the existing WASM snapshots, map movement, play state, module workshop, and manual GPT JSON protocol. See [quickstart](docs/P83_QUICKSTART.md) and [experiment report](P83_REPORT.md). This is a local experimental build, not a published release. Do not downgrade saves containing P8.3 rule state to an earlier client.

## P8.4 update
Human-reviewed candidate compiler: reference-only candidate numbers → explicit design → validated preview → reviewed snapshot → map import → P8.3 runtime. Includes original fixtures and private-library aggregate audit. See [quickstart](docs/P84_QUICKSTART.md) and [experiment report](P84_REPORT.md). Private source books and generated indexes are not distributed.
