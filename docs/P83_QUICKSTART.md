# P8.3 规则执行引擎快速入门

## 无需编译即可本地运行
在项目根目录执行 `python -m http.server 8788 -d web --bind 127.0.0.1`，浏览器打开 http://127.0.0.1:8788/。
不要直接双击 HTML：Worker、WASM、Service Worker 需要 HTTP/HTTPS 安全上下文。
GitHub Pages 的候选发布目录为 web/；本实验未发布。

1. 新建战役和一名 WASM 角色（例如 Fighter），完成种族选择。
2. 打开战术地图，选择“开始规则训练遭遇”。先攻由本地骰子决定。
3. 从 (1,3) 向 (5,3) 移动，经过 (3,3) 会触发雾纹警戒线。失败时受到伤害并停下，成功时继续移动。
4. 英雄可点击“使用规则：训练专注”进行感知属性检定，成功治疗，附赠动作消耗。敌人回合可复制提示词与手工粘贴 GPT 的 JSON。
5. 在“规则事件审计”查看触发、检定、资源、效果与到期。导出 JSON 可以在本版本重新导入。

## 作者工作流
模组工坊地图编辑器中打开“规则程序（原创或经审核 JSON）”，填写数据并校验应用，最后保存模组。
规则只在新开始的遭遇中加载，已有活跃遭遇保留原程序。敌人的检查与豁免加值可在“敌人检定档案”填六属性数值。
示例：
```json
{
  "schema":1,
  "rules":[{
    "id":"glow-trap",
    "name":"辉光警戒格",
    "trigger":{"type":"enterCell","cell":{"x":3,"y":3}},
    "side":"hero","target":"actor","repeat":"once",
    "test":{"type":"save","ability":"dexterity","dc":13},
    "onSuccess":[],
    "onFailure":[{"type":"damage","damageType":"force","dice":{"count":1,"sides":4,"bonus":0}}]
  }]
}
```
规则库文本与 effectCandidates 仍是参考，不会自动执行。当前不允许把书中自然语言直接当代码运行。
完整 union 类型与运行时约束在 src/effects.ts。
