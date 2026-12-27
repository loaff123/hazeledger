# How much can a 12-hour PM NowCast move?

[AirNow](https://www.airnow.gov/aqi/aqi-basics/using-air-quality-index/) describes short-term particle reporting. [EPA's PM fact sheet](https://19january2021snapshot.epa.gov/sites/static/files/2018-01/documents/nowcastfactsheet.pdf) explains adaptive weighting. The seven steps in the [Met One application note](https://metone.com/wp-content/uploads/2021/09/Using-the-Met-One-Instruments-BAM-1020-to-Compute-AQI-NowCast-Indices-Apr-2021.pdf) specify the concentration formula. This experiment tests what happens when the inputs are intervals. It stops before AQI conversion and requires a complete window.

## Exact bounds and proof

Write xᵢ for the reading i hours back, in integer tenths. Set m = min xᵢ, M = max xᵢ and w = max(1/2, m/M), with w = 1 at M = 0. The result in ticks is Σ xᵢ wⁱ / Σ wⁱ for i = 0 through 11.

1. For intervals [Lᵢ,Uᵢ], loop over m from min L to min U and M from max(m, max L) to max U. This covers every possible pair. Some pairs may require the same single hour to supply both distinct extremes. They are skipped after the feasibility check but still count toward the resource cap.
2. For a fixed pair, the denominator is constant and every coefficient is positive. Clip each interval to [m,M]. Its new low is aᵢ = max(m,Lᵢ) and high is bᵢ = min(M,Uᵢ). All clipped intervals are nonempty. Taking all aᵢ attains m. To also attain M, raise one eligible aⱼ to M. Exclude the only carrier of m when m differs from M. Choose the least increase wʲ(M−aⱼ).
3. Any feasible history must attain M at some j and still attain m. Its weighted sum is at least that of the all-low vector plus the change at j. The constructed history reaches the best of those lower bounds. Lowering one bⱼ to m with minimum loss proves the upper result symmetrically. When m = M the changes are zero.
4. With w = p/q, multiply all weights by q¹¹. BigInt products and cross-multiplication compare exact fractions. Decimal rendering is approximate. Truncation to tenths uses integer division. Extrema have concrete witnesses, but interior concentrations need not all be attainable.

The core uses O(12P) arithmetic steps and O(12) live slots for P candidate pairs, apart from integer sizes. `solve` additionally evaluates the baselines. The 250,000-pair limit can reject a sparse box even when direct enumeration might be cheap.

## Empirical check

The [EPA AirData archive](https://aqs.epa.gov/aqsweb/airdata/hourly_88101_2023.zip) supplies measurements at site 01-003-0010 in Baldwin County, Alabama, parameter 88101, POC 3, method 209. AQS readings are [public domain](https://www.epa.gov/outdoor-air-quality-data/do-i-need-request-permission-use-monitoring-data-and-graphics-airdata). The first monitor in this archive was used for convenience. Of 688 observed half-day blocks, 376 had all 12 readings eligible. The extraction groups by 2023 UTC date and hours 00–11 or 12–23, excluding qualified, missing, negative, off-grid or wrong-method entries. See [filters](tests/extract.py) and [retained inputs](results/windows.json). Timestamps identify the start of the newest sampling hour. Archive revisions can differ from real-time reports.

Every method sees the same independent ±10 tick intervals clipped at zero. This perturbation is a scenario assumption. No error distribution was fitted. A miss means the estimated lower bound is too high or the upper bound too low. The truncation column counts windows still missing at least one bound after both methods truncate to tenths.

| Method | Exact on both | Covers but wider | Misses either | Misses after truncation | Largest inward error (µg/m³) |
|---|---:|---:|---:|---:|---:|
| All lows and all highs |312|0|64|47|0.31169|
| Weight frozen at interval midpoints |307|4|65|51|0.42149|
| All distinct endpoint combinations |318|0|58|13|0.11543|

The corner search misses 25 lows and 50 highs, with overlap. It ties on most windows. Freezing the weight can overstate the range because its estimates need not be achievable with adaptive weights. [Rows](results/study.json) contain the two exact-search display values followed by arrays of baseline low, high and the two miss flags. Comparisons use rational values before display. The default case was selected **after** testing for the largest corner miss. The station and retained blocks cannot support population-wide error rates.

The default 15 September 23 UTC case represents 21¹² histories with only 441 candidate pairs. Its minimum uses 8.3 at both ages two and three, and w = 83/138. For the maximum, age three drops to 7.9 and w hits 1/2. In the synthetic control with the newest 11 readings at 1.0 and the oldest in [0,3.0], the two extreme histories put the oldest at 0.9 and 1.2. Both are interior.

## Independent checks and cost

- [Exhaustive enumeration](tests/oracle.mjs) scores every complete vector in 608 boxes, 628,251 histories in total. These include 600 seeded boxes and a full 3¹² case. The test rejects a modified witness with a coherent weight but the wrong score. A [damaged report](results/damaged.json) must separately fail import and replay.
- [A second solver](tests/frontier.mjs) uses the same pair domain but no cheapest-change rule. At each hour it propagates minimum and maximum partial sums in four states recording which required extremes have appeared. Inside each state the objective is linear, so only the first and last allowed tick of each class matter. All 376 windows matched exactly.
- [Benchmark](results/bench.txt) on Linux x64 Node 24.22.3, one fresh process per method. The same 12 intervals [140+4i,590+4i] in ticks give 120,780 candidate pairs. Wall time excludes process launch and file I/O. Peak RSS includes the runtime. The exact core took 469 ms and 41,080 KiB. All corners took 7.89 ms and 35,144 KiB. Both shorter baselines took under 1 ms. These single runs establish feasibility under 5 seconds and 256 MiB, with a substantial time cost for exactness.
- Chromium checks use 1280, 390 and 320 CSS pixels with keyboard and emulated touch, bilingual axe checks, a subpath reload, valid and invalid paste, an altered report and twelve exported files. Physical phones, assistive technology and other browsers remain untested.

## Reproduce

```sh
BENCH=1 sh tests/run.sh
npm ci --ignore-scripts --no-audit --no-fund
BROWSER=1 CAPTURE="$(mktemp -d)" sh tests/run.sh
```

Only browser checks need npm packages and Chromium. Set CHROMIUM if it is outside /usr/bin/chromium. Use a short system temporary directory. Playwright 1.62.1 (Apache-2.0) and axe-core 4.11.0 (MPL-2.0) are development dependencies only.

Optional provenance check with Python 3.11+ and curl, separate from offline use. The extractor verifies SHA-256 and refuses a changed revision.

```sh
curl -qfsSL https://aqs.epa.gov/aqsweb/airdata/hourly_88101_2023.zip -o hourly.zip
AQS=hourly.zip sh tests/run.sh
```
