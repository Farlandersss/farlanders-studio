# P8.2.1 本地工作流

依赖：Python 3、lxml、Node、npm；读取 CHM 时另需支持 CHM 的 7zz。

## 先审计，再生成本地规则包

保留源目录层级（不要把每本书所有 HTML 混进一个目录）。星尘 HTML 解压目录是用户本地已合法获取的资料。

```bash
python tools/audit_rule_library.py /path/to/local/xingchen \
  --profile xingchen --edition unknown --out /private/audit.json
python tools/rule_library.py /path/to/local/xingchen \
  --profile xingchen --edition unknown --label LocalXingchen \
  --origin "local-xingchen-revision" --out /private/rules.json
```

对于旧 CHM，沿用 P8.2 的 --sevenzip 参数，默认 edition 2014；先按书目审计后再尝试导入。星尘 profile 的旧版判定仅适用于该特定目录命名。
审计 JSON 包含缺口路径（不含规则正文）；每种适配器及书目都有统计。generic 表示使用通用提取，不表示精确结构化。若单包超过 20 MiB/12000 条，按书目分割并保留原始相对路径，例如复制一个书目目录到临时根目录中。保留相同 origin 与 profile；新版生成包 id 会与旧版不同，防止静默替换；不要同时保留两份相同内容的包，否则名称匹配会进入歧义。浏览器当前上限六包，整库容量需要下一阶段专项解决。旧版存档中的已审核怪物引用快照不受删除本地包影响。

```bash
npm ci
npm run build:all
npm test
python -m unittest discover -s tests -p 'test_*.py'
python -m http.server 8773 -d web
```

浏览器打开 http://localhost:8773/rule-library.html 导入自己的 JSON，选择 2014/2024/unknown 检索。核心资料的标签表示目录归类，不代表版权及正确性已核实。旧来源包没有标签时沿用 P8.2 审核策略；新导入标签未知、UA、第三方的条目无法直接提取为战斗模板。所有怪物候选仍需人工确认；这里只执行兼容的单次近战，不执行额外特性。
