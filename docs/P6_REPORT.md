# Farlanders Studio P6.1 — 沙盒兼容性实验（2026-12-30）
## 实验范围
使用 P5 本地恢复副本，独立创建 P6。未修改 GitHub 仓库、未推送、未复制官方冒险正文、地图或情节；没有实测《冰塔峰之龙》。原创测试模组《玻璃河谷》是技术夹具，不是公认成熟战役。
## 实现
- src/modules.ts：模组 schema 2（旧 schema 1 按原规则有效），各选项的 minutes（0–1440）、一次性定时事件（按计划时间及声明顺序固定点执行）、条件式线索解锁、确定性历史回放。存档 schema 3 不变；老客户端拒绝 schema 2 而非静默丢弃扩展语义。
- src/dm.ts：只将公开时间、最近 5 条已触发事件及已揭露线索放入本回合公开上下文，保持字节预算；不把 sandbox 原始对象传给 AI。
- web/workshop.js / index.html：新例程加载、耗时字段编辑、玩家侧世界时钟/事件/已揭露线索；高级事件与秘密仍需 JSON 编辑。
- web/sw.js：升级缓存，预缓存新例程。
- examples/riverglass.module.json / web/sandbox-example.js：三个可独立完成的委托，六种任务排列，时限改变路线，提前结束或全部完成，原创文本。
- tests/sandbox.test.mjs：自动回归；tests/browser_sandbox.py：待具备实际浏览器环境运行。
## 构建与测试
- 原 P5 的 65 项回归与新 6 项测试均通过，共 71 项，详见 logs/p6-unit.log。
- 六种委托顺序、定时分支、秘密在提供线索前不进入公开 AI prompt、120 步存档回放、数据约束、版本隔离通过。
- JS 语法检查通过；28 个 PWA 预缓存路径存在并实际 HTTP 200（logs/p6-static.log），这不是 service worker 离线行为证明。
- npm run build 未完成：本环境没有 tsc（logs/p6-build.log）。scripts/build-runtime.mjs 用 Node 24 stripTypeScriptTypes 生成 JS（不执行类型检查），然后运行全套测试。发布前仍须严格 tsc。
- 浏览器脚本真实执行但 Chromium 二进制缺失（logs/p6-browser.log）；没有真实浏览器/iOS 离线通过结论。此前 P5 日志不是 P6 测试。
## 模组格式说明
schema:2；sandbox.events: [{id,at,conditions,effects,text}]，at 为从战役开始计算的分钟数；条件为既有 flag / quest 条件，事件效果仅允许 flag。时间到且条件满足时触发一次；过期事件条件后来满足也可触发。每个 choice 可含 minutes；选择的效果与耗时作为原子交易，在完成时结算事件，不在途中中断旅行。sandbox.secrets: [{id,conditions,text}]，至少一个条件；解锁永久记录。两个数组最多各100项。
## 局限和下一阶段
- 当前仍是选项式世界导航；自然语言 AI DM 不能无约束执行状态变更。没有自动关联战斗结果、动态遭遇、随从与动态难度。
- 游戏时钟不是现实时间。休息/检定/自由叙事不自动推进时钟，需模组明确行动耗时。历史回放仍最多2000条选择，DM最多1000回合。秘密不进入公开 AI prompt，但整个模组与存档作为本地 JSON 可被读到，不能提供真正防剧透安全隔离。
- 下一阶段应以用户依法持有且提供的成熟冒险资料进行私人兼容性评估，不发布商业内容，不将原作逐场景复刻为公共模组。公开回归继续使用原创夹具。先恢复浏览器及严格编译验证，再考虑 GitHub 发布。
## 本地使用
在项目目录执行 `python -m http.server 8769 --directory web`，浏览器打开 http://127.0.0.1:8769/ ，模组工坊→载入沙盒测试→保存→开始冒险。也可导入 examples/riverglass.module.json。npm test 运行单元测试，npm run build 需要安装 TypeScript；Node 24 可运行 node scripts/build-runtime.mjs（非严格构建）。
