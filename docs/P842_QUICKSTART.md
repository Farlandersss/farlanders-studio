# P8.4.2 · 专注与反应实验
解压完整工程，从项目根目录启动：
```bash
python -m http.server 8791 --directory web
```
访问 http://127.0.0.1:8791/（PWA 要求 localhost 或 HTTPS，首次完整缓存需联网；不是双击 HTML）。无需 API Key。

1. 新建战役，创建 Cleric 或 Paladin 角色，至少完成种族选择。法术书中点击「准备：Shield of Faith · Cleric」及/或「准备：Bless · Cleric」，确认准备法术的时机符合规则。其他职业不会有这两项准备按钮。
2. 战术地图 → 开始专注与反应训练遭遇。开局掷先攻。选择英雄回合 → 读取可施放法术 → Shield of Faith／Bless → 点击自身棋子 → 确认施法。
3. 信仰护盾消耗附赠动作，增加 2 AC；祝福术消耗主要动作，对攻击和豁免加 1d4。均需法术位和专注。本实验只支持自身目标。受伤后自动检定专注；可以主动结束，新的专注法术替代旧的。
4. 英雄回合结束后，若相邻敌人的回合在免费 GPT 手动协议或本地行动中发起离开近战范围的移动，地图停在离开前的位置，等待「发动借机攻击」或「放弃借机攻击」。也可导出待处理的战役并重新导入。反应结算后仍执行剩余合法路径，若移动者倒下则停止。敌人可先以 disengage 命令消耗主要动作撤离。
5. 新遭遇可勾选「在新遭遇启用英雄借机攻击暂停（实验）」；旧存档不强制开启该规则。实验暂不支持敌人对英雄借机攻击。战斗结束/中止清除专注。
6. 可用原有训练遭遇和 P8.4 规则审核包，也可导入旧档。不要将新版存档用旧客户端重新编辑。

## 复现测试
```bash
npm ci
npm run build:all
npm test
python -m unittest discover -s tests -p 'test_*.py'
# 另一个终端启动 HTTP 服务器后，执行以下浏览器测试（Python Playwright + Chromium）
CHROMIUM_PATH=/path/to/chromium python tests/browser_p842.py
```
实际生产使用 crypto 随机骰，浏览器脚本只为测试可复现而注入固定值。外部 GPT 仍需要其服务的网络、账号及使用额度；本地规则执行无需 GPT token。
