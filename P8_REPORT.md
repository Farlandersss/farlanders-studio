# Farlanders Studio P8 Module Lab 实验报告
日期：2026-12-30  
阶段：P7.2 枭熊定位与重连修复 + P8 PDF→地图模组原型；未改动 GitHub 线上仓库。

## 结论
推荐继续独立 Studio 数据模型 + Borealis WASM 本地规则 + Owlbear SDK 视图桥接，而非 Fork 整个 VTT。PDF 先本地分批提取，再制作人工审核的数据包；AI 只处理当前任务的文字和战斗状态，避免反复上传大 PDF、底图及整个模组。本次使用原创两页 PDF，不代表冰塔峰之龙已转换。

## 实现与路径
| 功能 | 文件 |
|---|---|
| 本地页级文本、120 DPI 预览、源 SHA256、人工裁切配方 | tools/pdf_ingest.py |
| 原创测试 PDF 与可重复生成配方 | tests/fixtures/clockwork-workshop.pdf、tests/fixtures/make_pdf_fixture.py、examples/p8-workshop-recipe.json |
| 提取证据、经审核地图与 schema 3 模组 | examples/pdf-extraction/、examples/workshop-map.png、examples/p8-workshop.module.json |
| 数据模型、引用校验、图像约束、当前场景遭遇生成 | src/cartography.ts、src/modules.ts |
| 图像上传/下载、格子编辑、怪物模板、校验 | web/cartography-ui.js、web/workshop.js |
| 模组场景→本地 VTT、规则引擎、免费 GPT 手动协议 | web/vtt-ui.js、src/vtt.ts、web/app.js |
| 枭熊矩形偏移修复、同场景同战役恢复绑定 | web/obr-adapter.js |
| 本地数据隔离、离线缓存 | web/db.js、web/sw.js |

模块包保存场景、分支、NPC、任务、怪物模板、二维网格、底图、页码来源与出处备注。地图绑定剧情场景。怪物模板含 HP、AC、先攻、移动和一种攻击配置；出生点、障碍格和怪物引用存在性校验。支持最多 40×40 格、每场 1–20 敌人及一位英雄。图片仅 PNG/JPEG、单张约 750 KB、总计约 1 MB，核对声明尺寸和地图比例；这不是完整图像安全检测。图像和来源备注不进入战斗 AI 协议。原 PDF 仅在电脑本地处理，输入上限 128 MiB；分批选页上限 100 页。超过 40 MB 的实际模组尚未试验。

## 验收记录
- 严格 TypeScript 编译 + esbuild 插件构建通过（logs/p8-build.log）
- 83/83 Node tests 通过，0 失败（logs/p8-unit.log）；含实际 Borealis WASM 的角色编译与 P8 模组战斗、非法格/引用/图像拒绝、旧 schema 1/2 兼容、SDK 矩形坐标和 resume。同一套测试此前 P7.1 78 项。
- 实际 Poppler 提取原创两页 PDF，来源哈希锁定；生成 6,814 字节的模组 JSON、800×640 裁切地图（检查原始渲染图与地图数据）；地图 10×8，6 障碍格，敌人 HP 9、AC 12。
- Chromium 131 Playwright：iPhone 13、iPad Mini、桌面三种模拟视口全部通过，浏览器 JS 无 pageerror，未发生页面横向溢出。在工坊编辑障碍、校验、保存；启动模组、构筑 Fighter 角色并选择 Human；在棋盘移动、拒绝超距、粘贴手动 AI JSON（测试脚本构造，不调用 GPT API），伤害确实由本地规则计算；断网刷新；战斗胜利，敌人 HP 0；导出导入独立档案，地图和胜利保留。测试专用固定 RNG，正式代码使用随机数（logs/p8-browser.log）。
- 实际 Owlbear SDK 3.1.0 bundle 经跨源 iframe postMessage 连接本地模拟宿主通过，棋子创建、双向拖动、违规恢复、不修改无关对象（logs/p8-sdk.log）。矩形与重新绑定新增检查见 Node SDK contract mock。P8 未连接真实线上 Owlbear 房间。
- 浏览器初始环境 Chromium 包装脚本找不到真正二进制，临时安装 @sparticuz/chromium@131.0.1 后解决（logs/p8-browser-missing-binary.log）；浏览器脚本最初忘切换角色队伍 tab 以及选中隐藏工坊地图元素，修正测试导航和选择器，再成功，不是生产功能故障（logs/p8-browser-initial-*）。

## 限制、决策与下一步
- 尚不自动理解全文、识别 NPC/怪物与地图图例、抽取嵌入素材原图、OCR、网格检测、分割区域；PDF 的 recipe 必须人工审定，不能把结果当完整自动模组转换。已提供可观测提取中间层，扫描页标记 ocr_needed。
- 模组地图原点、裁切、行列及墙体由作者设置；图片仅在 Studio 棋盘自动渲染。枭熊需手动导入下载的底图、匹配网格，未实现自动资产上传、雾战、动态视野或圆形头像贴图，棋子当前为有名称首字的圆形标记。
- P7.2 仅 SDK 合约测试；真实房间需验收矩形、刷新恢复、切换房间等。恢复只针对启动时同一战役与场景的元数据，切换房间不自动联动。
- 当前战斗仍单英雄、正交网格、简化训练近战，非完整 D&D 战术规则；尚未将战斗胜利写成自动剧情任务/flag，允许重复开始该地图遭遇；战斗中禁止切换剧情。需要下一版实现遭遇持久状态、剧情触发、玩家/DM 视图。
- 免费 GPT 手动复制粘贴；没有调用收费 API，也并非 GPT 不消耗自身 token/额度。存档和图片在本地，与其他战役隔离；导出包含模组和图像，勿公开未经授权的商业内容。
- 下一阶段优先真实 PDF 样本导入（用户提供合法文件，电脑本地处理，不上传整 PDF）、自动网格候选/手动校准、怪物数据匹配 SRD、PDF 页码证据索引、遭遇状态和自动剧情联动，再真实枭熊测试。未部署 P8、不修改任何既存仓库。
