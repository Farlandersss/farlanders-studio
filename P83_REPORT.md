# Farlanders Studio P8.3 · 统一规则执行引擎实验报告
2026-12-30 · P8.2.4 独立副本 · 未改动任何 GitHub 仓库或线上站点

## 一、结论
P8.3 完成有界声明式 DSL 的第一版执行闭环。原 P8.2.4 规则库、模组导入、角色构筑、旧存档、手工 AI 和枭熊适配器均保留。实验是可运行的浏览器原型，不是完整 D&D 自动裁判。新代码不需要 API key；GPT 手工模式仍受用户所用聊天产品额度限制，但本地结算不消耗模型 token。

设计采用 TypeScript 判别联合与运行时严格校验，不在 Rust/WASM 中重复实现已有构筑逻辑。WASM 原产物未重新编译；实际加载执行已构建的 Borealis WASM，获取能力修正、豁免、技能、AC、先攻、HP、法术位、速度等。原规则库检索与可执行层隔离，不自动激活参考候选。

## 二、源码与数据边界
| 文件 | 新旧关系与职责 |
|---|---|
| src/effects.ts | 新建，DSL、约束、事件、目标、检定、资源、效果、状态、计时及审计 |
| src/vtt.ts | 接入进入格、首回合/后续回合开始、回合结束、主动规则；逐格移动、停止、状态攻击修正、死亡/胜败同步；AI envelope |
| src/play.ts | 仍是 HP、伤害、治疗、动作与资源唯一账本，增加规则来源，复用已有敌人治疗处理 |
| src/cartography.ts | 模组地图可附 Program；敌人模板可附 RuleProfile，严格校验并传入遭遇 |
| web/vtt-ui.js | 训练遭遇、状态显示、主动规则和审计，真实掷骰由本地执行 |
| web/cartography-ui.js | 规则 JSON/敌人检定档案编辑器；保存后新遭遇使用 |
| web/sw.js、index.html、manifest.webmanifest | 实验版本标识和离线缓存升级 |
| web/obr-adapter.js | 沿用既有 SDK 适配器；权威位置在移动遭遇陷阱后回写 |
| tests/effects.test.mjs、tests/browser_p83.py | 新专项回归与浏览器端到端测试 |

执行路径：模组作者审核规则 → JSON 运行时 schema 校验 → 本地战斗事件 → 检查触发与目标及前置条件 → 校验/扣减资源 → 本地 d20 或直接执行 → 成功/失败分支 → play 状态修改 → 更新棋盘与规则审计 → 持久化。

不是让 GPT 生成任意 JSON 来改变血量。AI envelope 仍然是 farlanders-vtt/1，包含 campaignId、revision、encounterId、seq、command。新增 useRule 仅允许 actor、ruleId、target。过期、跨战役、错角色、无权限、非法目标、额外字段、规则不存在、成本不足均拒绝。AI 提示只给当前可用动作摘要和战况，不给完整规则程序或陷阱格。导出存档会含整个规则程序，所以不是对可读存档的保密沙箱。

## 三、DSL v1 支持表
| 能力 | 本轮范围 |
|---|---|
| 触发器 | enterCell、turnStart、turnEnd、use |
| 触发过滤 | hero/enemy/any；once/perActor/repeat；目标状态、最低 HP |
| 目标 | 事件/主动单位本身；主动规则可选相邻敌对存活单位 |
| 检定 | 六能力 check/save；具名技能 check 使用 WASM 技能 total；敌方六能力显式 profile，无默认零，未配置时拒绝 |
| DC | 1–40；普通检定/豁免比较总值，不是攻击自然 1/20 规则 |
| 分支 | 成功、失败独立有序效果；无检定仅成功分支 |
| 效果 | 伤害、治疗、poisoned/restrained；伤害骰 1–10 颗，d4/6/8/10/12/20，加值 -20 至 20 |
| 状态 | 中毒影响攻击/能力检定；束缚速度为零、自身攻击劣势、对其攻击优势、DEX 豁免劣势；优势劣势互抵 |
| 持续时间 | 目标回合结束次数 1–10；同类不叠加，较长持续时间保留；目标已有状态先到期，再执行本回合结束规则 |
| 成本 | use 必须 action/bonus，英雄可额外消耗 standard/pact 法术位或库存物品；敌人仅动作成本 |
| 约束 | ≤24 条规则、每分支≤4效果、≤2成本，规则日志≤2000；不允许脚本、递归触发、任意表达式或远程调用 |

同一命令在克隆的战役上运行，异常时原状态不改变；成本失败不会追加触发记录、伤害、消耗动作。普通攻击仍使用既有 play 攻击结算。审计记录骰子、总值、DC、成功、效果、持续时间及成本。显示伤害/治疗为请求量（不是扣除临时 HP、封顶后实际差值）；最终 HP 以 play 状态为准。

## 四、SRD 5.2.1 的校对范围
实际检查随工程提供的 `wasm/srd-5.2.1/rules/conditions.json`（ID_2024_CONDITION_POISONED、ID_2024_CONDITION_RESTRAINED）与 `rules/glossary.json` 中 Ability Check、Advantage、Disadvantage、Difficulty Class 等条目。
- 中毒：攻击和属性检定劣势；不默认使豁免劣势。
- 束缚：速度零，攻击相关优势/劣势，敏捷豁免劣势。移动路线经过触发器时在触发格停止，而非穿过该格。
- 优/劣势同时存在时抵消。普通 check/save 使用掷骰加属性、技能或豁免修正比较 DC，和攻击自然骰逻辑分开。
- 法术位和契约法术位沿用 WASM 和 play 的独立资源池。
- 原创训练遭遇不是 SRD 中某个法术、魔法物品或商业模组的复现；DC、伤害及计时均为实验作者定义。
SRD 5.2.1 来源署名见 wasm/NOTICE 与 wasm/srd-5.2.1/ATTRIBUTION.md；Borealis MIT/Apache-2.0，SDK 等依赖保留原许可。星尘/天麟商业书籍原文、CHM、私有索引不会随源码分发。

## 五、实测结果
| 命令或环境 | 结果 |
|---|---|
| npm run build:all | strict TypeScript 与 Owlbear SDK 插件打包成功 |
| npm test（旧基线） | 93/93 通过 |
| npm test（新全量） | 106/106 通过（新增 13 个专项测试） |
| python -m unittest discover -s tests -p 'test_*.py' | 37/37 通过 |
| Playwright Chromium 131 · iPhone 13 模拟视口 | 通过 |
| Playwright Chromium 131 · iPad Mini 模拟视口 | 通过 |
| Playwright Chromium 131 · Desktop 1280×900 | 通过 |

专项覆盖：经过触发格中断；成功/失败分支；一次性触发；状态到期、攻击优势/劣势及抵消；真实 WASM 技能、豁免、Wizard 标准位、Warlock 契约位；资源回滚；临时 HP、致命伤害；回合开始/结束；敌人显式档案；非法规则及 AI 注入拒绝；地图模组引用；枭熊 SDK mock 拖过陷阱后纠正棋子位置。

浏览器遭遇“雾纹工坊”：Fighter 人类创建 → 先攻 → 从(1,3)尝试移动到(5,3) → (3,3)敏捷豁免失败、伤害与束缚、移动停在本格 → 训练专注、消耗附赠动作 → 束缚到期 → 手动粘贴敌人移动和雾脉冲命令 → 中毒 → 断网刷新 → 本地攻击胜利 → 导出并重新导入，审计仍在。三个视口无横向溢出、无 pageerror。测试使用固定随机源以便复现，发布代码实际使用 crypto RNG。
不等同于真实 iOS Safari、枭熊线上房间或真人免费 GPT 的联机验收；本轮采用 SDK 合约 mock 与实际浏览器本地运行，AI 命令由测试程序模拟粘贴。

复现：
```sh
npm ci
npm run build:all
npm test
python -m unittest discover -s tests -p 'test_*.py'
python -m http.server 8788 --bind 127.0.0.1 -d web
# 另一个终端（需 Python playwright 及 Chromium）
CHROMIUM_PATH=/path/to/chromium python tests/browser_p83.py
```
日志：logs/p83-build.log、p83-node-baseline.log、p83-node.log、p83-python.log、p83-browser.log。
已处理两次失败：实验环境重启后 /usr/bin/chromium 无实际二进制；从 npm 包 @sparticuz/chromium 131.0.1 恢复可执行文件，仅用于测试，未打包。测试中原本共享 base 规则对象，被模组无效坐标测试污染，导致后续三例失败；改用 structuredClone 隔离 fixture 后全量通过。初始失败日志保留。npm 代理配置警告不影响结果。

## 六、兼容性与未完成项
- 老战役没有 vtt.rules 时按旧逻辑运行；旧模组没有 map.rules 时照旧加载；原 schema 3 及 P1/P0 迁移路径未改。新存档中 rules 子 schema=1，含程序、触发历史、状态和审计。旧客户端可能忽略新字段，禁止拿 P8.3 活跃遭遇降级继续玩；正式发布需更强的功能版本门禁。
- 目前是战术遭遇范围的规则执行，不是通用的所有 D&D 规则实现。仅单英雄加多个敌人、四方向方格、5 尺相邻目标；没有范围模板、远程攻击、反应、中断栈、专注、中止状态方式、状态免疫、抗性/易伤计算、半伤舍入、持续时间按小时/分钟、重复豁免、DC 动态公式、充能/同调、环境物件及多人队伍。
- 规则伤害类型现阶段是审计标签，不能据此宣称自动处理抗性/免疫；敌人技能档案、怪物施法资源未实现。状态仅影响本地图遭遇，不跨战斗；目标倒地后的状态无需继续单独计时。非地图旧战斗面板未接入此 DSL。
- 现有 P8.2.4 参考候选不会自动编译，作者需审核填写 DSL；没有把完整商业书籍规则自动变为可执行内容。今后建议建立候选→审查→可执行规则的映射和来源引用。
- 本轮不迁移至 Rust：先维持 WASM 构筑与 TypeScript 战斗解释器边界，再按真实使用规模评估是否统一实现。没有重做所有角色、法术或怪物规则。
- P8.4 建议：规则编译器及审查工作台（来源/edition、缺字段诊断、DSL 预览、可执行覆盖指标）；随后扩展抗性/免疫、条件全集、距离与范围、豁免重试、专注和反应，逐类建立 SRD 规则测试向量。

## 七、交付
本目录为 P8.2.4 完整独立派生实验源码，含 web/ 已构建产物、原 WASM 与其源码、历史公开规则适配器、原始原创测试材料、P8.3 测试与报告。不含 node_modules、不含商业 CHM 或私有规则包；无需 git clone 或线上仓库修改即可本地启动。没有修改或推送线上项目。
