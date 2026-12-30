# Farlanders Studio — P7 VTT Bridge 实验报告
日期：2026-12-30。状态：独立实验版 v0.7，未覆盖、未修改、未推送现有 GitHub 仓库。
## 1. 结论
P7 完成了真实 Borealis WASM 角色和本地规则裁定、统一的网格状态、VTT 命令协议、原创战斗地图、实际 SDK 插件打包，以及双向同步的跨源 iframe 合同实验。原 P6.1 的 71 项回归测试全部保留通过，P7 新增 7 项，共 78/78。另有三种真实 Chromium 视口的端到端测试与一项真实 SDK 跨源通信测试。未连接真实 Owlbear 服务房间；不能宣称线上房间兼容性已验证。未发送真实 GPT API 请求，AI JSON 由测试脚本按协议构造。未引入商业冒险素材。
## 2. 上游检查与选择
| 项目/源码 | 实际检查发现 | P7 决策 |
| --- | --- | --- |
| [saebr/ai-dm plugin/src/board.js](https://github.com/saebr/ai-dm/blob/master/plugin/src/board.js#L48-L126)，blob 3027c114059b16dbe922304d7151839f2a42bfe7 | 官方 SDK addItems、updateItems、getItems，实现棋子创建及坐标操作 | 借鉴接口，不复制代码；使用圆形 Shape 而非外链图片 |
| [server/index.js](https://github.com/saebr/ai-dm/blob/master/server/index.js#L27-L58)，blob 9688f7b5075427f821b8d9747106cad40b9c257c | 先 upsert 位置，再读取 prev；可能令距离校验比较的是更新后的值 | P7 先校验旧状态，再事务保存 |
| [server/bridge/index.js](https://github.com/saebr/ai-dm/blob/master/server/bridge/index.js#L1-L52)，blob 2749aff568c7200a2e1cf7f43ab95ccc76bae0f9 | WebSocket 接收、广播、请求相关 ID，所读代码无显式鉴权与房间级路由 | 不复用后台；在 GM 扩展 iframe 内直接使用本地引擎，绑定战役/遭遇/场景 |
| [server/rules/pdf-ingest.js](https://github.com/saebr/ai-dm/blob/master/server/rules/pdf-ingest.js#L50-L65)，blob e83e6e57be92bbe9a8b050a3e84f118786c11317 | PDF 解析为文本分块而非可执行冒险 | 不将其误认为模组编译器 |
| [Owlbear SDK](https://github.com/owlbear-rodeo/sdk) / [Items API](https://docs.owlbear.rodeo/extensions/apis/scene/items/) / [Grid API](https://docs.owlbear.rodeo/extensions/apis/scene/grid/) / [Manifest](https://docs.owlbear.rodeo/extensions/reference/manifest/) | MIT SDK；实际安装固定版本 3.1.0，检查 ShapeBuilder、GenericItemBuilder、SceneItemsApi、SceneGridApi、MessageBus 和 getDetails 代码/类型 | 使用真实 SDK 打包，并用跨源 iframe 宿主模拟器检查真实消息协议，不冒称真实房间 |
saebr 仓库的独立 LICENSE 此前查询返回 404，README 声明 MIT；本次未复制该项目代码。SDK 及打包依赖许可保存在 licenses/，原有 WASM 双许可证与 SRD 署名继续保留。
## 3. 架构与权限
玩家或 GPT JSON → farlanders-vtt/1 提案 → 版本/战役/遭遇/序号/角色权限检查 → 地图四方向 BFS、移动预算、近战距离 → applyPlay 真正执行骰子、伤害、回合 → IndexedDB 保存 → 浏览器和 SDK 场景投影。敌人只允许 DM 提案；英雄只允许玩家操作。一次只处理一个动作，不执行任意 JS，不接受模型提供的伤害/骰子结果/角色属性。SDK 仅在 GM 授权、已准备好且正方形网格的绑定场景内操作带 Farlanders 标签的对象；无关对象不修改。场景绑定参数、重复棋子、过期提案、越权、超距一律拒绝或恢复权威位置。应用内部不需要后台、API key、Discord 或公网 WebSocket。
地图引擎保存在 Campaign.vtt（schema 1），整体 Campaign schema 3 保留；P5/P6 老存档可向前导入。P7 带活跃 VTT 状态的新存档不宜导回旧版本，因为旧客户端不认识棋盘约束。SDK 房间数据是展示层，不代替本地存档。插件 iframe 内存储可能与独立站点因浏览器分区而分离，通过导出/导入备份迁移，不能假定跨站自动共享。导入会生成新战役 ID，应绑定新空白场景。
## 4. 文件清单
- src/vtt.ts：Grid、Cell、Token、EncounterSpec、Vtt、Envelope，BFS，开始遭遇，移动/攻击/结束回合，结果与存档，公开地图提示词。
- src/model.ts：存档验证接入；现有 play.ts 作为唯一伤害和回合计算来源。
- web/vtt-ui.js / index.html / app.js / style.css：战术地图页，点击格子、近战、免费 GPT 手动提案、无模型训练对手、日志、插件桥。主动遭遇时隐藏旧战斗操作面板以避免绕过规则。
- web/obr-adapter.js：官方 SDK 依赖注入，GM 与场景绑定、棋子投影、拖动回读、拒绝回滚。只同步本遭遇标记的对象。
- plugin/entry.js、scripts/build-plugin.mjs、web/owlbear-runtime.js、web/owlbear.html、web/owlbear-manifest.json：真实 SDK 打包与插件入口。
- tests/vtt.test.mjs：真实 WASM 及 SDK mock；tests/browser_vtt.py：三视口真实页面；tests/obr_host.html、tests/browser_owlbear_sdk.py：跨源建模宿主，非真实 Owlbear 服务。
## 5. 构建与实际测试
环境：Node 24.24.0；TypeScript 5.9.3；esbuild 0.25.12；Owlbear SDK 3.1.0；Chromium 158（@sparticuz/chromium，仅测试工具，未加入产品依赖）。
| 验收 | 结果 |
| --- | --- |
| npm run build:all | PASS，严格 tsc + SDK ESM bundle |
| npm test | PASS 78/78（71 原有 + 7 P7） |
| 真正 WASM 遭遇 | PASS：种族、先攻、移动、敌方攻击、伤害、结束回合、胜利/击倒、独立导入 |
| 非法/越权/重复/过期命令 | PASS：墙、占用、移动预算、射程、当前回合、角色权限、重复、注入字段 |
| SDK mock | PASS：双向同步，错位回滚，保留无关对象，拒绝非 GM 和更换场景 |
| iPhone 13 / iPad Mini / Desktop | PASS 三种模拟视口，真实 Chromium（不是实机 iOS Safari）；创建角色、JSON 敌方行动、离线重载后胜利、JSON 导出导入、无横向溢出 |
| SDK 跨源 iframe | PASS：真实打包 3.1.0 SDK 通过 postMessage 与合同模拟器通信，生成 Shape、合法拖动写入、非法拖动回滚、本地移动反向同步；没有访问真实 Owlbear 房间 |
| 线上真实 Owlbear | 未验收；需要用户 GM 房间和授权，以及独立 HTTPS 实验部署 |
| 真实 GPT / 其他模型 | 未调用；测试 JSON 按协议构造，免费手动模式和本地训练对手可用 |
日志：logs/p7-build-all.log、logs/p7-unit.log、logs/p7-browser.log、logs/p7-sdk-browser.log，初始失败 logs/p7-unit-initial-failed.log 与 logs/p7-unit-guard-message-initial.log。
## 6. 发现并修正的问题
1. P6 环境缺少 tsc 与 Chromium。此次 npm 安装了编译器和真 SDK；Chromium 使用测试专用的 @sparticuz/chromium 158，最初 import 路径误用 build/esm/index.js，改用 package exports 对应 build/index.js 后解压可执行程序。
2. 无种族的 Fighter WASM 快照步行速度 0，初始地图测试失败。现在开始遭遇要求有效步行速度；真实测试选择 Human 后得到 30 尺，不制造默认规则属性。
3. SDK 模拟测试原期望错误提示文本与加强场景参数防护后的提示不一致，修正断言后全套通过。
4. 真实 SDK 代码审查确认 updateItems 接受完整 item 对象，并以 Immer 生成部分更新；适配器按此传入真实对象，合同模拟真实协议响应，而非只做同进程函数调用。
## 7. MVP 限制
- 1 名英雄与最多 20 名敌人；训练武器明确假定熟练（1d6+力量），非完整武器装备规则；所有棋子 1 格，四方向移动、5 尺近战。尚无斜向移动、远程攻击、法术、特殊地形、动态光照、视线、掩体、机会攻击、自动死亡豁免或法术区域。英雄倒下停止训练，不代表死亡。
- 持久化地图尚未与模组的地点/地图素材自动关联，原创测试遭遇可由代码配置 EncounterSpec；P8 才建立通用模组地图导入及编辑器。枭熊采用原创色块/圆形，不复制任何受保护地图和 UI。
- 对真实枭熊的渲染、拖拽权限、多人、iframe 存储隔离、弹窗关闭后台同步、服务端事件行为均有待真实房间验证；目前插件弹窗打开才同步。枭熊地图原点默认 (0,0)，请用空白正方形网格，设 5ft；尚无自动标定图片原点或真实格尺校验。
- 同一房间只有一名本地权威 GM 使用者；没有多 GM/多客户端认证与分布式同步。依循本地优先，不把第三方 SDK 投影当作真实战役状态。
- 不自动连接免费 ChatGPT 网页，用户需复制提示词和粘贴 JSON；不能保证模型生成的提案合法，严格本地校验为必要环节。
## 8. 运行和复现
解压进入 P7_Farlanders_Studio，已经包含构建产物。直接执行 `python -m http.server 8770 --directory web`，访问 http://127.0.0.1:8770/ 。新建战役、创建 WASM 角色，选择 Race（如 Human），切换战术地图，开始原创训练遭遇。英雄点击空格移动、相邻敌方棋子攻击、结束回合；敌方回合复制提示或本地训练对手。结束后导出战役。
重新构建：`npm ci`，`npm run build:all`，`npm test`。
真实枭熊实验须使用独立 HTTPS 站点托管 web/，不要覆盖已有线上 P5；发布前设置实际 base URL，例如 `FARLANDERS_PLUGIN_BASE=https://example.org/p7/ npm run build:plugin`，manifest 链接为该站点的 /p7/owlbear-manifest.json。按 Owlbear 官方扩展安装教程添加扩展，在一个新建 GM 房间内打开新空白场景，打开插件，创建或导入测试角色，绑定；部署前验证 URL 和浏览器存储权限。此流程本报告未在真实服务执行。
浏览器回归：安装 playwright 与可运行 Chromium，设置 CHROMIUM_PATH；分别运行 web/ 8770 及项目根 8771 静态 HTTP 服务，执行 python tests/browser_vtt.py 与 python tests/browser_owlbear_sdk.py。模拟宿主仅供测试，绝不作为真实枭熊产品。
## 9. 下一步门槛
先在独立 HTTPS 实验地址部署 P7，再由用户 GM 房间确认插件安装、形状坐标/拖拽、真实场景事件、房间切换、离开重连、完整遭遇与备份。通过后才考虑合并现有 GitHub。随后 P8 设计通用模组数据规范，逐步添加地图图片、网格标定、地图障碍与遭遇规则，不需要提前复制商业模组。
