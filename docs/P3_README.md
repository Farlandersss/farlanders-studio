# Farlanders Studio P3 — AI DM 手动桥接

独立实验版本，继承 P2 的规则引擎、IndexedDB 多角色/多战役、模组工坊和分支剧情。未修改原 GitHub 仓库。

## 启动

在本目录运行：
```bash
python -m http.server 8772 --directory web
```
打开 http://localhost:8772/。已附编译后的 JS/WASM，无需安装 Rust、Node 或任何 AI API。手机正式访问需要 HTTPS；首次加载需联网，缓存完成后可离线管理战役与执行已复制的回复。外部 ChatGPT 聊天本身仍需网络与可用额度。

## 开始 AI 跑团

1. 建立自由战役，或「模组工坊 → 载入原创示例 → 保存模组 → 开始冒险」。
2. 可在角色队伍构筑角色；进入 AI DM 标签。
3. 添加已知公开事实、待解之谜或本机秘密。秘密不会进入自动生成的请求，完整战役导出仍包含秘密。
4. 选行动角色并填写意图，点击「生成 DM 请求」与「生成公开上下文」。复制文本到免费版 ChatGPT 或其他文本 AI；无需 API。
5. 回到工作台，粘贴 JSON，点「验证并预览」。核对叙事、行动、DC 和事实，选择确认提交或取消。不自动发送、不自动提交。
6. 检定由本机掷骰并记录；继续生成下一回合，将新上下文复制过去。更换聊天时照样使用生成的上下文。当前未处理请求能在刷新后恢复；导入另一个战役副本时必须重新生成请求。
7. 随时导出 JSON 备份。不能把完整备份直接发给 AI，因为包含主持人私有信息。

## 功能与限制

- 允许三种动作：叙事、模块当前可用选项、能力/技能/豁免检定（后两种需 WASM）。拒绝任意属性改写、金钱、装备、战斗等未授权动作。
- 每个请求绑定战役 ID、请求 UUID、版本修订。过期回复、其他战役回复以及额外字段无效。角色或事实的任何持久化修改都会使待处理请求过期。
- 上下文覆盖当前公开信息、全部公开事实/谜题、最近12条日志和8个 DM 回合；不承诺 AI 理解完整历史。重要长期事实可由玩家记录。
- 规则检定使用现有 Borealis 快照的修正值；DC 和优势/劣势须由玩家确认。自然 1/20 不在本有限检定原型中自动成功/失败。没有全量条件修正、命中伤害、战斗回合、库存、法术消耗或多人同步。
- 测试使用协议样例模拟 AI 回复，没有实际访问 ChatGPT 或调用 API，不宣称外部 AI 每次都准确遵守协议。
- iOS Safari 真机未测试；本机 IndexedDB 可能被浏览器清理，务必及时备份。
- 兼容 schema 1/2/3 旧战役；P3 的 schema3 可选 dm 字段，不建议用旧版本编辑 P3 存档。

## 开发复现

```bash
npm install
npm run build
npm test
```
先启动本地 HTTP 服务，然后执行（Python Playwright 与可运行 Chromium）：
```bash
python tests/browser_dm.py
P2_URL=http://localhost:8772/ python tests/browser_modules.py
P1_URL=http://localhost:8772/ python tests/browser.py
```
环境变量 CHROMIUM_PATH 可指定 Chromium；LEGACY_PRIVATE 可指向个人旧存档。私人原始档案不打包。规则引擎沿用 P0 已验证的 WASM，Rust 源码及许可证仍附在 wasm/。如需要重编译，见 build-wasm.sh。

协议详见 docs/DM_PROTOCOL.md，模组格式见 docs/MODULE_FORMAT.md。Borealis MIT OR Apache-2.0、SRD 5.2.1 CC BY 4.0，保留归属说明。
