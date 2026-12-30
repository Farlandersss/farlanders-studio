# P8.1 PDF Import Lab 使用方法

P8.1 是独立的本地实验副本，使用 fs-lab-p81 IndexedDB 与缓存，不覆盖 P8/P7 或线上仓库。旧模组 schema 1–3 未变，旧战役可通过导出 JSON 再导入。浏览器界面使用预构建产物，不需重新编译。

## 运行
在本目录打开终端：
```sh
python -m http.server 8770 --directory web
```
打开 http://127.0.0.1:8770/ ，进入模组工坊，点击「PDF 导入审核」。可以点击「载入原创验收样本」体验本地报告，也可以导入真实的审核 JSON。

## 首次处理自己的 PDF（电脑）
Python 3.11+，Pillow、NumPy、Poppler (pdfinfo，pdftotext，pdftoppm)。OCR 需要可执行的 Tesseract 和对应语言包；本轮实际验证 eng。测试另需 PyMuPDF、Playwright、Chromium、ReportLab。
```sh
python -m pip install pillow numpy
python tools/pdf_candidates.py "my-adventure.pdf" --pages 1-15 --out review.json
# 扫描版（示例英文 OCR）
python tools/pdf_candidates.py "my-adventure.pdf" --pages 1-15 --ocr --lang eng --out review.json
```
PDF 最高 128 MiB，每批最多 100 页；报告最高约 18 MiB，必要时拆分。全 PDF 哈希锁定，但只渲染选页；预览压缩到最长边 900px。检测到的网格和深色单元格只是候选，线支持度不是概率。OCR 当前只在文字层非常少时运行，不做混合页逐区 OCR。图像仅支持轴对齐方格候选，阴影、照片、表格、旋转及无网格地图可能漏报或误报。

## 审核并生成可玩的模组
1. 在审核页导入 review.json。查看页码、正文、候选原文；NPC/场景有显式名称时可选择采用。
2. 选择地图页，确认裁切百分比（左/上/右/下）和行列，应用校准。按需采用深色格候选，再手动切换障碍格。
3. 在英雄/敌人模式下布置两个不同的出生点。选择怪物候选，核对全部九类数值字段；缺失字段不自动补值。填写模组、场景名称和地点，选择场景文本，NPC 可选。确认来源与规则。
4. 校验并下载 farlanders-reviewed-recipe.json。原始 PDF 无需传到浏览器或 GPT。
```sh
python tools/pdf_ingest.py assemble "my-adventure.pdf" farlanders-reviewed-recipe.json --out my-module.json
```
配方必须使用与报告 SHA256 相同的 PDF。assemble 从原页重新渲染并裁切到不超过 Schema 3 的图像预算。将 my-module.json 导入 Studio 的模组工坊，继续编辑剧情、NPC、任务、地图等。当前审核器输出一张地图、一名英雄出生点、一个敌人模板、单场景草稿，非完整冒险转换器。

## 验证
```sh
npm ci
npm run build:all
npm test
python tests/test_pdf_candidates.py -v
python tests/large_pdf_smoke.py
CHROMIUM_PATH=/path/to/chromium python tests/browser_p81.py
```
最后一项需要本地 web 服务先启动。日志 logs/p81-*.log。测试 RNG 仅注入测试环境，生产规则依旧使用随机数。数据只在本机保存和文件导出；如将提示词复制到 GPT，则该文本会由 GPT 处理并消耗自身额度。请仅处理自己有权使用的模组，不公开分发未经授权的内容。
