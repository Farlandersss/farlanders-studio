# P8 Module Lab — 使用方法
独立实验版，浏览器数据库 fs-lab-p80，不读取或覆盖 P7.1 本地存档。可通过旧版 JSON 导入建立新战役。

## 运行
```sh
python -m http.server 8770 --directory web
```
打开 http://localhost:8770/ 。web/ 已包含构建产物和 WASM。首次加载后由 Service Worker 缓存。不要直接双击 HTML。

在模组工坊载入 P8 地图示例 → 战术地图（可切换障碍格、英雄出生点、怪物）→ 校验 → 保存模组 → 开始冒险 → 角色队伍 → 创建 WASM 角色并选择种族 → 战术地图 → 开始模组遭遇。敌人回合可复制指令到免费 GPT，把返回 JSON 粘贴回校验执行，或使用固定本地训练对手。没有 API Key，也没有模型调用费用；免费 GPT 自己的额度仍适用。

下载底图按钮可导出地图 PNG/JPEG，供 Owlbear 手动导入。当前版本不自动同步底图或校准原点；实际枭熊安装需 HTTPS 静态托管实验版，插件 manifest URL 参照 P7 的安装说明。

## 本地 PDF 工具（电脑）
需要 Python 3.11+、Pillow、Poppler (pdfinfo / pdftotext / pdftoppm)。生成原创测试 PDF 另需 reportlab。
```sh
python tools/pdf_ingest.py extract tests/fixtures/clockwork-workshop.pdf --pages 1-2 --out extracted
python tools/pdf_ingest.py assemble tests/fixtures/clockwork-workshop.pdf examples/p8-workshop-recipe.json --out imported.module.json
```
提取输入 PDF 最高 128 MiB，一批最多 100 页。原文件不会离开本地。对于自己的 PDF，先提取指定页，根据页码文本和预览整理人工审核 recipe。参考 examples/p8-workshop-recipe.json：sha256 必须对应原文；module 是 schema 3 模组；crops 使用相对整页的归一化左上原点坐标 [x0,y0,x1,y1]。assemble 只执行审核裁切与嵌入；导入网页时执行规则与引用校验。扫描页标记 ocr_needed；此版本没有 OCR、图像目标检测或自动剧情解析。不要公开分发未经授权的素材。
 
## 构建、验证
```sh
npm ci
npm run build:all
npm test
# 另启动 http.server 8770，安装 Python Playwright 和 Chromium 后：
CHROMIUM_PATH=/path/to/chromium python tests/browser_p8.py
# SDK iframe 模拟宿主另需 python -m http.server 8771 --directory .
CHROMIUM_PATH=/path/to/chromium python tests/browser_owlbear_sdk.py
```
P8 本轮日志为 logs/p8-*；其他日志来自历史实验。旧版源码及许可证继续保留。
