# Farlanders Studio P8.2 Rule Library 实验报告
日期：2026-12-30。独立实验副本，未提交、推送或覆盖任何现有 GitHub 仓库。

## 一、实现情况
P8.2 新增本地规则索引导入、双语检索、按版隔离、来源追溯、模组怪物模板审核引用和实际战斗流程。保留 P8.1 PDF 审核、Borealis WASM、免费 GPT 手动 JSON 交互和存档导入导出。传承 Schema 3，旧怪物模板不需要新增字段。

| 文件 | 内容 |
|---|---|
| tools/rule_library.py | CHM/HTML 导入器、GBK/GB2312/UTF-8 解码、目录版号、源文件 SHA256、HTML 标题和 WPS 样式段落、候选统计、纯文本索引 |
| src/rule-library.ts | pack 校验、双语精确或关键词检索、版本硬过滤、歧义拒绝、人工审核转为兼容怪物快照 |
| web/rule-store.js | 独立 IndexedDB 私有规则包存储，最多6包，每包20 MiB |
| web/rule-library.html/.js/.css | 规则资源管理和证据查看 |
| src/cartography.ts、web/cartography-ui.js | 可选 libraryRef，匹配后审核采用/替换当前模板，保留出生点引用，快照不依赖资源库在线 |
| src/db.ts、web/sw.js | P8.2 独立实验存档数据库及离线缓存 |
| tests/fixtures/rule-library、examples/p82-original-rules.json | 原创测试资料，覆盖六类索引和同名双版本 |
| tests/rule-library.test.mjs、tests/test_rule_library.py | 6项 Node 新测试，6项 Python 新测试 |
| tests/browser_p82.py、tests/browser_private_rule_smoke.py、tests/private_rule_smoke.mjs | 三终端端到端与真实私有包验收 |

## 二、实际资料检查
### 天麟 CHM（用户此前提供）
使用完整版 7-Zip 7zz 从原始 19.85 MB CHM 直接提取 HTML，而非只使用上轮解包结果。1195 个 HTML/HTM 输入，2 个跳过或解析失败，产出 5043 条参考候选，约 11.53 MB JSON。发现旧式 Word HTML 的怪物标题 p.a1、专长/职业标题 mso-outline-level；解析器据此适配。严格候选统计：
- rule 1838，monster 243，spell 1410，equipment 702，class 794，feat 56。
- 5043 均按用户确认的旧版来源标记 2014。
- 候选包含章节、子段落、表格行、重复来源，不等于唯一法术、职业或装备数量。部分字段缺失、复杂布局误差仍需确认。
- 实际包通过 TS 校验，浏览器 IndexedDB 导入 5043 条、刷新保留；以大地精/Hobgoblin 双语精确匹配同一条目，2024 过滤返回零；2014 怪物禁止进入 2024 战斗。

### 星尘 GitHub HTML 适配
实际通过 GitHub 连接器读取指定文件：<https://github.com/kagangtuya-star/DND5e_chm_xingchen/blob/c3cb7c848c001b4327c6ba0d4c4b5802c32365e8/玩家手册2024/法术详述/0环.htm>，源 blob SHA 33550e3e1bc8cb84c68e947bc1912dd593f27a61；提交 c3cb7c848c001b4327c6ba0d4c4b5802c32365e8。GBK/GB2312 meta，H4 英文 ID，P 中 BR 和 STRONG 标签。将该文件在临时私有目录实际运行解析器：34 个 2024 法术候选，34 项均有英文别名，四字段施法时间/射程/成分/持续时间分别均为 34，英文精确检索通过。仅验证这一份实际星尘文件；未验证其整个仓库、新版怪物图鉴、DMG 或更多版式。仓库 LICENSE 为 GPL-3.0，不能据此推断第三方商业书籍翻译均获得再分发权。

## 三、规则数据边界和验收
采用 Schema 1 规则资源包，条目版号 2014/2024/unknown；显式目录版号优先，无版标按调用者提供参数（混合来源建议 unknown，仍需审核，不是自动鉴定版本）。只执行经过人工审批的 2024 怪物数值快照（HP、AC、步行速度、先攻加值、单次简单 5 尺近战）。先攻由现有引擎开战掷 d20 + 加值。未提供加值可推算 DEX 基础加值，标记 dex-base-only 必须核对特性；未提供 DEX 或其他数值时保留 null，不伪造。2014 尚无独立游戏引擎，不能混入当前 2024 WASM；可查阅，禁止直接采用。
- Match: 双语名称规范化、完全匹配、指定版本/类别；歧义展示多个候选，不自动选择。关键词搜索也可查纯文本。
- libraryRef 保留 pack/entry ID、edition、source SHA256、相对路径/锚点、origin（由用户指定提交或资源来源）。源 hash 用于追溯，非授权或签名证明。旧 Word HTML 没有 id 时 anchor 是内部标题位置，不是实际超链接。
- 引用将审核过的数值复制进 Schema 3，不依赖本地库在线；手工修改模板字段时解除引用。地图出生点和模板 ID 保持关联。规则全文及来源不进入 AI 战斗提示。
- 法术、职业、专长、装备目前只做结构化参考；部分法术四字段、装备表格价格重量伤害等提取，不自动实现特性、职业、咒语、伤害类型、豁免/抗性、多重攻击、远程或飞行。不能视为完整 D&D 规则引擎。

## 四、验证日志
- npm run build:all 严格 TS 和 esbuild 通过。89/89 Node tests（此前83，新增6）。6/6 新 Python tests，8/8 P8.1 Python 回归；合计103项，0失败。
- Chromium 三种模拟终端：iPhone 13/iPad Mini/Desktop 均通过。规则包导入/刷新、2014/2024 同名隔离、中文精确匹配、未审核转入拒绝、审核替换原模板且保留地图出生点、WASM 角色、手动 AI JSON（脚本构造，不调用 GPT API）、离线刷新和击败怪物、战役导出导入保持 libraryRef；无 JS pageerror，页面无横向溢出。
- P8.1 三终端端到端回归通过：候选报告、审核配方、实际 PDF 裁切、Schema 3 导入、战斗、离线胜利。
- 私有 CHM 及星尘样例 TS 验证通过；真实私有 CHM 浏览器存储与过滤通过。真实 Owlbear 房间与真实 iOS Safari 设备未重新验证。
- 日志 logs/p82-*。初次私有包旧式 HTML 属性误识别（含车辆0属性、误解析60）修正为严格属性分数与修正值一致、限制相邻块范围；另对 Word 大纲标题和装备行增强，最后验证5043条。使用临时 Chromium 131 实际运行，正式代码随机掷骰，测试专用固定 RNG。

## 五、隐私与交付
原始 CHM、真实星尘 HTML 及派生私有规则包仅在实验临时目录；没有复制进源码归档，亦未上传或提交到公开站点。归档仅保留已有开放 SRD/许可证、原创样本、程序和聚合结果日志。用户应在自己电脑上按 docs/P82_QUICKSTART.md 重新提取其有权使用的源，导入浏览器本地 IndexedDB。不要公开分发商业规则书内容。P8.2 与历史本机数据库隔离，需经 JSON 导入迁移，旧存档格式兼容。后续优先验证星尘更多真实版式，增加可编辑的规则候选核验、受控版本转换、可执行规则动作 DSL、多攻击、魔法、豁免及特殊能力，才考虑支持实际2014引擎或完整模组。
