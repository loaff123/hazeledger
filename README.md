# HazeLedger

[Try HazeLedger · 在线体验](https://loaff123.github.io/hazeledger/)

In a 12-hour PM₂.₅ record from Baldwin County, checking all 4,096 combinations of hourly endpoints gives 11.492 to 13.412 µg/m³. Letting readings move **inside the very same intervals** widens the range to 11.376 to 13.493. The readings come from a monitor. The ±1.0 µg/m³ perturbation is an experiment.

HazeLedger computes the smallest and largest weighted concentrations possible under the 12-hour particulate NowCast formula on a 0.1 µg/m³ grid. The smallest and largest hourly readings determine the weight, so moving one hour can change the influence of eleven others. Inspect the two histories that reach the extremes before trusting a shortcut.

## Try the case

Toggle **Minimum** and **Maximum**. Gold diamonds show readings inside their permitted intervals. Select a column or use the arrow keys to inspect its value and weight share. Apply a single edit or use **Paste 12 ranges** to replace the entire window. Enter one lower and upper pair per line, newest first, in µg/m³. The chart runs left to right from the oldest reading to the newest.

**Save JSON** exports the intervals and calculations. **Import** recomputes and checks the report, then opens it as a custom window. The file excludes monitor metadata and observed markers. Calculations run locally. Reports include all input ranges.

## Offline use

Node.js 22.12 or later. No runtime packages.

```sh
node cli.mjs
node cli.mjs --json results/input.json > audit.json
node cli.mjs --verify audit.json
sh tests/run.sh
```

The first command prints the Baldwin comparison and both histories. The last runs the offline checks, including the 376-window study. To serve the editor, use a fresh output directory.

```sh
sh build.sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory dist
```

Open <http://127.0.0.1:8000/hazeledger/>. For benchmark, browser and raw archive verification see [the technical report](REPORT.md).

### JSON units

Input and witness arrays use **integer tenths**, newest first. For example, 138 means 13.8 µg/m³. Use the same lower and upper value for a fixed hour.

```json
{"hours":[[138,158],[103,123],[75,95],[66,86],[107,127],[134,154],[110,130],[100,120],[104,124],[121,141],[130,150],[89,109]]}
```

The report gives each endpoint as the fraction `n/d` in tenths and `value` in µg/m³ for display. The denominator is positive. Fractions need not be reduced. You can also import `solve` or the faster bounds-only API `bounds` from `engine.mjs`. Replay checks internal consistency only.

### Scope

Exactly 12 consecutive, nonnegative hourly values. Independent inclusive bounds, at most 1,000 µg/m³ and 250,000 candidate minimum/maximum pairs. JSON files up to 1 MB. Computation is synchronous. Missing hours, continuous values between ticks, correlated drift and instrument calibration are outside the model. The range describes sensitivity under specified assumptions. It gives no confidence level, official AQI, forecast or health guidance.

[Acceptance tests](ACCEPTANCE.md) · [Measurements and results](results/) · [MIT software and public-domain data](LICENSE)

## 简体中文

在美国阿拉巴马州鲍德温县的一段 PM₂.₅ 实测记录上，假设每小时可独立上下浮动 1.0 µg/m³。遍历全部 4,096 组端点，得到的加权浓度范围是 11.492 至 13.412 µg/m³。允许取区间内部的值后，范围扩大到 11.376 至 13.493。原因在于小时浓度的最大值和最小值会一起改变历史读数的权重。

切换“最小值”和“最大值”，金色菱形会标出取得极值时位于区间内部的读数。点击柱列或用方向键检查各小时，也可粘贴 12 行上下限，以逗号或制表符分隔。输入从最新一小时开始，图中最新一小时在右侧。保存的 JSON 包含输入区间和计算结果，重新导入会先复算，再按自定义窗口打开。

使用 Node.js 22.12 或更高版本，运行 `node cli.mjs` 查看案例，`sh tests/run.sh` 离线复测。命令行 JSON 的输入和极值序列以 0.1 µg/m³ 为一个整数单位，网页直接输入 µg/m³。报告中 n/d 以十分之一为单位，value 已换算成 µg/m³。

模型只处理连续 12 小时非负读数，最多检查 250,000 对候选极值。假设区间不代表实际仪器误差，结果也不是置信区间。未覆盖缺测、相关漂移和连续取值。请勿用于发布官方 AQI 或作健康决策。
