# P8.2 Rule Library 本地使用
实验副本使用 fs-lab-p82 IndexedDB，独立规则库 fs-p82-private-rule-library。旧战役通过旧版导出 JSON 再导入；不自动移动旧数据库。已包含预构建的 web/，不需要先 npm 编译。

## 运行
```sh
python -m http.server 8770 --directory web
```
打开 http://127.0.0.1:8770/，模组工坊中进入「本地规则库」。
点击「载入原创测试资料」可体验同名2014和2024怪物差别，并查看六类索引。

## 私有规则来源
使用你有权使用的 CHM 或 HTML 文件夹。工具采用 Python 3.11+ 与 lxml，CHM 另需完整版 7-Zip 7zz（精简 7za 常不支持 CHM）。
```sh
python -m pip install lxml
python tools/rule_library.py "你的天麟版.chm" --sevenzip 7zz --edition 2014 --label "我的天麟版" --out my-private-rules.json
python tools/rule_library.py "你的星尘HTML文件夹" --edition unknown --label "我的星尘资源" --origin "本地确认的版本或commit" --out my-xingchen-rules.json
```
目录名含 2014、2024、2025 或 PHB24 等显式版本标识时按命名归类；未标识的目录按 --edition。混合目录建议先选 unknown，再核对来源和分批导入，不应将全库一律视为 2024。支持 GBK/GB2312 与 UTF-8；忽略脚本和样式，将内容存作纯文本。每包最多 20 MiB 或 12000 条候选；浏览器最多六包。大库请按书目分包。私有 JSON 不包含在公开源码中，也不要提交到 GitHub。

在规则库页面选择本地 JSON，等待导入成功，按 2014/2024/未知及六类搜索。完整名称匹配可用中文、英文或显式英文 HTML ID；同名多个来源展示候选，不静默选取。规则正文、职业、专长、法术、装备是参考索引，并不是可执行效果。

## 模组引用与实际战斗
在原有模组工坊打开一份 Schema 3 模组，进入战术地图，使用「规则库怪物名称」搜索精确名称。
只有 2024 条目可桥接到当前 WASM 规则的简化战斗；2014/未知条目只能查阅。缺失先攻、移动或兼容攻击时拒绝采用。先攻由开战时骰 d20 + 加值，而不是将加值当作最终骰点。
选择单次攻击候选，核对 HP、AC、移动、先攻加值和伤害，勾选确认。可新建怪物模板，也可替换当前模板（保留地图出生点引用）。模组保存数值快照与 pack ID、entry ID、源 SHA256、路径、锚点、edition、origin。规则库删除或更新不会改变已有战役；手动修改模板属性会解除引用（变成手工模板）。先攻从 DEX 推算的基础值仍需核对特殊修正。攻击只桥接单次、简化 5 尺近战，所有其他能力需后续实现。

角色队伍仍使用 Borealis WASM；免费 GPT 手动模式和 P8.1 PDF 导入审核继续可用。模板来源文本不进入 AI 地图协议；规则检索结果由用户按需参考，不自动向 GPT 或任何后端发送全文。

## 验证
```sh
npm ci
npm run build:all
npm test
python tests/test_rule_library.py -v
python tests/test_pdf_candidates.py -v
CHROMIUM_PATH=/path/to/chromium python tests/browser_p82.py
CHROMIUM_PATH=/path/to/chromium python tests/browser_p81.py
```
浏览器测试需要 web 的本地 HTTP 服务运行。真实私有资源可选择运行 PRIVATE_RULE_PACK=本地JSON 环境变量的 tests/browser_private_rule_smoke.py（不输出原文、不会上传文件），或 node tests/private_rule_smoke.mjs 本地包路径。不要提交私有数据或截图。
