# P8.4.1 · 本地法术执行实验

## 启动
解压完整工程。无需部署服务器或申请 API Key。预编译的应用在 web/，运行：
```bash
python -m http.server 8790 --directory web
```
在同一设备访问 http://127.0.0.1:8790/。PWA 离线缓存需要 localhost 或 HTTPS，首次访问仍需成功加载全部缓存。不要双击 index.html。

## 体验法术
1. 新建战役 → 创建 Wizard 角色 → 完成种族选择。
2. 在 Cantrip (Wizard 1) 选 Fire Bolt，在 Spellbook (Wizard 1) 选 Burning Hands。
3. 角色法术书中点击「准备：Burning Hands · Wizard」，确认符合职业可变更准备的时机。程序读取并重新验证 WASM 状态；战斗中禁止变更准备。
4. 「战术地图」→「开始法术训练遭遇」；开局才掷先攻，若怪物先行，可让本地训练对手行动或使用免费 GPT JSON 模式。
5. 英雄回合点击「读取可施放法术」，选择法术、施法职业及法术位，点击地图瞄准格。地图高亮显示范围，文字列出将影响的活棋子；核对目标后确认施法。
6. 检查行动日志、生命值和法术位消耗。导出 JSON 可保留战役；旧版存档仍可导入。
7. 五级 Wizard 可以在新的法术书选择中加入 Fireball、Lightning Bolt 并准备，再体验球形、直线范围。球形可能波及自己。

## 重新构建和测试
```bash
npm ci
npm run build:all
npm test
python -m unittest discover -s tests -p 'test_*.py'
# 另一个终端启动上面的 HTTP 服务器，再执行：
CHROMIUM_PATH=/path/to/chromium python tests/browser_p841.py
```
浏览器脚本需要 Python Playwright 和 Chromium；SRD 5.2.1 的 WASM 本轮沿用上游已编译二进制，Rust 源和构建脚本保留。测试替换随机数只是为了可复现，正式应用没有固定骰值。真实 Safari / Owlbear 在线房间及 GitHub Pages 本轮没有验收。

## 免费 GPT
模型无需重算这些法术，也不能通过地图 AI 命令提供伤害数或骰值。本机执行不消耗 AI token。敌人回合仍可复制提示词到外部 GPT 并粘贴 JSON；这一步使用外部 GPT 自己的免费额度/网络。
