import { examples } from './examples.mjs'
import { solve } from './engine.mjs'

const $ = (id) => document.getElementById(id)
const set = (id, value) => ($(id).textContent = value)
const make = (tag, value = '') => {
  const e = document.createElement(tag)
  e.textContent = value
  return e
}
const tr = (en, cn) => (zh ? cn : en)
const units = (ticks) => (ticks / 10).toFixed(1)
const decimal = (x) => x.toFixed(5)
const age = (i) =>
  i === 0
    ? tr('Latest hour', '最近一小时')
    : tr(i === 1 ? '1 hour ago' : i + ' hours ago', i + ' 小时前')
let zh = false,
  mode = 'min',
  hour = 0,
  scenario = 0,
  report

function labels() {
  document.documentElement.lang = zh ? 'zh-CN' : 'en'
  document.title = 'HazeLedger · ' + tr('PM₂.₅ sensitivity', 'PM₂.₅ 敏感性分析')
  document
    .querySelectorAll('[data-t]')
    .forEach((el) => (el.textContent = tr(...el.dataset.t.split('|'))))
  set('lang', tr('简中', 'English'))
  $('case').replaceChildren(...examples.map((ex, i) => new Option(tr(ex.title, ex.zh), i)))
  if (scenario < 0) $('case').add(new Option(tr('Custom ranges', '自定义区间'), -1))
  $('case').value = scenario
  const ex = examples[scenario]
  const reading = ex?.observed ? solve({ hours: ex.observed.map((v) => [v, v]) }).min.value : null
  set(
    'central',
    reading === null
      ? ''
      : tr('Calculated from readings alone · ', '仅用原始观测计算 · ') +
          reading.toFixed(3) +
          ' µg/m³',
  )
  set(
    'credit',
    ex
      ? tr(ex.description, ex.descriptionZh)
      : tr(
          'Custom sensitivity test · Each hour can vary independently in steps of 0.1 µg/m³.',
          '自定义敏感性测试 · 各时段可以独立变化，步长为 0.1 µg/m³。',
        ),
  )
  $('help').replaceChildren(
    ...[
      tr(
        'Choose one value from each of the 12 intervals in steps of 0.1 µg/m³. The latest hour has weight 1. Each hour back multiplies the weight by w. Divide the smallest reading by the largest in the series to get w, with a floor of 0.5. For all zeros we set w to 1.',
        '每个区间按 0.1 µg/m³ 步长取一个值。最近一小时权重为 1，每向前一小时，权重乘以系数 w。该系数等于 12 个值中的最小值除以最大值，最低为 0.5。全零时设为 1。',
      ),
      tr(
        'Sum the weighted concentrations and divide by the sum of weights. The displayed range gives the two extremes before truncation. Values between them may be unattainable. The table rounds to five decimals. Export JSON for exact fractions in tenths of µg/m³.',
        '各小时浓度乘以对应权重，求和后除以权重总和。显示范围是截断前的两个极值，中间的数值不一定都可以达到。表格四舍五入到五位小数。导出 JSON 可查看以 0.1 µg/m³ 为单位的精确分数。',
      ),
      tr(
        'Uniform endpoints compares all lows and all highs. Corners checks every combination of low and high. Fixed weight uses w from the unrounded interval midpoints. The exact search also checks interior values, which can change the weight of every older hour.',
        '统一端点法只比较全取下限与全取上限。端点组合法遍历全部上下限组合。固定权重法根据未舍入的区间中点计算 w。精确搜索还会检查区间内部数值，这些数值可以改变此前每个时段的权重。',
      ),
      tr(
        'Toggle the minimum or maximum to inspect a series attaining it. Select an hour and apply changes before switching columns. The plotted series is a possible scenario. A white ring marks the archived observation where available.',
        '切换最小值和最大值，查看达到极值的一组方案。选择时段并在切换前应用更改。图中方案是假设情景。如有存档观测，白圈表示观测值。',
      ),
      tr(
        'Enter 0 to 1,000 µg/m³ with at most one decimal. Keep the search within 250,000 candidate pairs of smallest and largest readings. Import rechecks a complete saved report. Reports preserve intervals and computed results only.',
        '请输入 0 至 1,000 µg/m³ 的数值，最多一位小数。最大值与最小值的候选组合以 250,000 对为限。导入时重新核验完整报告，报告仅保存区间和计算结果。',
      ),
    ].map((t) => make('p', t)),
  )
}

function inspect(i) {
  hour = i
  $('older').disabled = i === 11
  $('newer').disabled = i === 0
  const [lo, hi] = report.input.hours[i],
    result = report[mode],
    x = result.values[i]
  set('hour', age(i))
  set('value', units(x))
  set(
    'position',
    lo === hi
      ? tr('Fixed', '固定')
      : x === lo
        ? tr('Lower bound', '下限')
        : x === hi
          ? tr('Upper bound', '上限')
          : tr('Inside interval', '严格在区间内'),
  )
  const w = result.weight
  const sum = Array.from({ length: 12 }, (_, j) => w ** j).reduce((a, b) => a + b, 0)
  set('share', ((100 * w ** i) / sum).toFixed(3) + '%')
  $('lo').value = units(lo)
  $('hi').value = units(hi)
  set('invalid', '')
  for (const btn of $('bars').children) btn.setAttribute('aria-pressed', String(+btn.value === i))
}
function marker(btn, kind, y, height) {
  const mark = make('i')
  mark.className = kind
  mark.style.top = y + '%'
  if (height !== undefined) mark.style.height = height + '%'
  btn.append(mark)
}
function plot() {
  const { hours } = report.input,
    observed = examples[scenario]?.observed
  $('observed').hidden = !observed
  const low = Math.min(...hours.map((h) => h[0]), ...(observed ?? [])),
    high = Math.max(...hours.map((h) => h[1]), ...(observed ?? []))
  const step = Math.max(1, Math.ceil((high - low) / 3.6))
  const base = Math.max(0, Math.floor((low + high) / 2 - 2 * step))
  const top = base + 4 * step
  const y = (x) => (100 * (top - x)) / (4 * step)
  for (const e of $('plot').querySelectorAll('.tick')) e.remove()
  for (let k = 0; k <= 4; k++) {
    const line = make('div')
    line.className = 'tick'
    line.style.top = k * 25 + '%'
    line.append(make('span', units(top - k * step)))
    $('plot').prepend(line)
  }
  const points = []
  $('bars').replaceChildren(
    ...hours.map(([lo, hi], i) => {
      const x = report[mode].values[i]
      const btn = make('button')
      btn.value = i
      btn.setAttribute(
        'aria-label',
        age(i) +
          tr(', range ', '，区间 ') +
          units(lo) +
          ' – ' +
          units(hi) +
          tr(', selected ', '，所选值 ') +
          units(x) +
          (observed ? tr(', observed ', '，观测值 ') + units(observed[i]) : '') +
          ' µg/m³',
      )
      btn.title = btn.getAttribute('aria-label')
      const label = make('span', i)
      label.className = 'age'
      btn.append(label)
      marker(btn, 'interval', y((lo + hi) / 2), y(lo) - y(hi))
      if (observed) marker(btn, 'dot', y(observed[i]))
      marker(btn, x > lo && x < hi ? 'diamond' : 'point', y(x))
      points.push(1150 - i * 100 + ',' + y(x) * 2.5)
      btn.onclick = () => inspect(i)
      btn.onkeydown = (e) => {
        const next = { ArrowLeft: i + 1, ArrowRight: i - 1, Home: 11, End: 0 }[e.key]
        if (next >= 0 && next < 12) {
          e.preventDefault()
          inspect(next)
          $('bars').children[next].focus()
        }
      }
      return btn
    }),
  )
  $('path').firstElementChild.setAttribute('points', points.join(' '))
  inspect(hour)
}
function difference(a, b) {
  const n = BigInt(a.n) * BigInt(b.d) - BigInt(b.n) * BigInt(a.d)
  const delta = Number(n) / Number(BigInt(a.d) * BigInt(b.d)) / 10
  return delta < 0.00001 ? delta.toExponential(2) : delta.toFixed(5)
}
function overlay(value) {
  mode = value
  for (const btn of document.querySelectorAll('.modes button'))
    btn.setAttribute('aria-pressed', String(mode === btn.value))
  const r = report[mode]
  set(
    'factor',
    tr('Shown path · w = ', '所示方案 · w = ') +
      r.weight.toFixed(5) +
      tr(
        '. Each hour back has this fraction of the next hour’s weight.',
        '。每往前一小时，权重就乘以这个系数。',
      ),
  )
  plot()
}
function render() {
  labels()
  const { min, max, missLow, missHigh, corners } = report
  set('range', min.value.toFixed(3) + ' – ' + max.value.toFixed(3))
  set(
    'verdict',
    missLow || missHigh
      ? tr(
          missHigh && missLow ? 'Corners miss both extremes' : 'Corners miss one extreme',
          missHigh && missLow ? '端点组合遗漏两个极值' : '端点组合遗漏一个极值',
        )
      : tr('Corners reach both extremes', '端点组合可达到两个极值'),
  )
  const gaps = []
  if (missLow) gaps.push(tr('Lower by ', '最小值再降低 ') + difference(corners.min, min) + ' µg/m³')
  if (missHigh)
    gaps.push(tr('Higher by ', '最大值再升高 ') + difference(max, corners.max) + ' µg/m³')
  set(
    'gap',
    gaps.length
      ? gaps.join(' · ') +
          tr('. An interior value can change the weight.', '。区间内部的值可以改变权重。')
      : tr(
          'Allowing interior values leaves these limits unchanged for this set of intervals.',
          '对于当前这组区间，允许取内部值并不会改变上下界。',
        ),
  )
  const truncate = (x) => units(Number(BigInt(x.n) / BigInt(x.d)))
  const band = (x) => truncate(x.min) + ' – ' + truncate(x.max)
  set(
    'truncated',
    tr('After truncating to tenths, exact search gives ', '截断到一位小数后，精确搜索得到 ') +
      band(report) +
      tr(' and corners give ', '，端点组合得到 ') +
      band(corners) +
      ' µg/m³.',
  )
  $('methods').replaceChildren(
    ...[
      [tr('Uniform endpoints', '统一端点'), report.endpoints],
      [tr('Fixed weight', '固定权重'), report.fixed],
      [tr('All corners', '全部端点组合'), report.corners],
      [tr('Exact search', '精确搜索'), report],
    ].map(([label, result]) => {
      const row = make('tr'),
        name = make('th', label)
      name.scope = 'row'
      row.append(name, make('td', decimal(result.min.value)), make('td', decimal(result.max.value)))
      return row
    }),
  )
  const grouped = (x) => BigInt(x).toLocaleString('en-US')
  set(
    'work',
    grouped(report.histories) +
      tr(
        report.histories === '1' ? ' possible history · ' : ' possible histories · ',
        ' 组可能序列 · ',
      ) +
      grouped(report.pairs) +
      tr(report.pairs === 1 ? ' candidate pair' : ' candidate pairs', ' 对候选极值组合'),
  )
  overlay(mode)
}
function load(index, computed = solve({ hours: examples[index].hours })) {
  scenario = index
  report = computed
  mode = report.missHigh && !report.missLow ? 'max' : 'min'
  hour = Math.max(
    0,
    report.input.hours.findIndex(
      ([l, h], i) => l < report[mode].values[i] && report[mode].values[i] < h,
    ),
  )
  set('error', '')
  render()
}
$('older').onclick = () => inspect(Math.min(11, hour + 1))
$('newer').onclick = () => inspect(Math.max(0, hour - 1))
$('case').onchange = (e) => load(+e.target.value)
$('lang').onclick = () => {
  zh = !zh
  set('error', '')
  render()
}
for (const b of document.querySelectorAll('.modes button')) b.onclick = () => overlay(b.value)
$('guide').onclick = () => $('method').showModal()
$('close').onclick = () => $('method').close()
$('edit').onsubmit = (e) => {
  e.preventDefault()
  const fields = ['lo', 'hi'].map((id) => $(id).value.trim())
  const [lo, hi] = fields.map((s) => Math.round(Number(s) * 10))
  if (fields.some((s) => !/^\d+(?:\.\d)?$/.test(s)) || lo > hi || hi > 10000) {
    set(
      'invalid',
      tr(
        'Use 0–1000 with at most one decimal. Lower must not exceed upper.',
        '请输入 0–1000，最多一位小数，下限不能大于上限。',
      ),
    )
    return
  }
  const hours = report.input.hours.map((pair, i) => (i === hour ? [lo, hi] : pair))
  let next
  try {
    next = solve({ hours })
  } catch {
    set(
      'invalid',
      tr(
        'Search too large. Narrow the ranges to stay within 250,000 pairs.',
        '搜索规模过大，请缩小区间，将组合数限制在 250,000 对以内。',
      ),
    )
    return
  }
  report = next
  scenario = -1
  set('error', '')
  render()
}
$('download').onclick = () => {
  const link = make('a')
  link.download = 'hazeledger.json'
  link.href = URL.createObjectURL(
    new Blob([JSON.stringify(report, null, 2) + '\n'], { type: 'application/json' }),
  )
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}
$('open').onclick = () => $('file').click()
const canonical = (_, v) =>
  v && typeof v === 'object' && !Array.isArray(v)
    ? Object.fromEntries(
        Object.keys(v)
          .sort()
          .map((k) => [k, v[k]]),
      )
    : v
$('file').onchange = async (e) => {
  const file = e.target.files[0]
  if (!file) return
  e.target.value = ''
  try {
    if (file.size > 1000000) throw Error()
    const saved = JSON.parse(
      new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer()),
    )
    const computed = solve(saved.input)
    if (JSON.stringify(computed, canonical) !== JSON.stringify(saved, canonical)) throw Error()
    load(-1, computed)
  } catch {
    set(
      'error',
      tr(
        'Import failed. Choose a complete unmodified HazeLedger JSON report under 1 MB.',
        '导入失败，请选择小于 1 MB 的完整、未经修改的 HazeLedger JSON 报告。',
      ),
    )
  }
}
load(0)
$('bulk').onclick = () => {
  $('matrix').value = report.input.hours.map((h) => h.map(units).join(', ')).join('\n')
  set('problem', '')
  $('batch').showModal()
  $('matrix').focus()
  $('matrix').select()
}
$('cancel').onclick = () => $('batch').close()
$('replace').onclick = () => {
  const rows = $('matrix')
    .value.trim()
    .split('\n')
    .map((row) => row.split(/[,\t]/).map((s) => s.trim()))
  if (
    rows.length !== 12 ||
    rows.some(
      (r) =>
        r.length !== 2 ||
        r.some((s) => !/^\d+(?:\.\d)?$/.test(s)) ||
        Number(r[0]) > Number(r[1]) ||
        Number(r[1]) > 1000,
    )
  ) {
    set(
      'problem',
      tr(
        'Check all 12 rows. Use ordered pairs from 0 to 1000 with up to one decimal.',
        '请检查 12 行。每行输入 0 至 1000 的有序数对，最多一位小数。',
      ),
    )
    return
  }
  const hours = rows.map((r) => r.map((x) => Math.round(Number(x) * 10)))
  let next
  try {
    next = solve({ hours })
  } catch {
    set(
      'problem',
      tr('More than 250,000 pairs. Narrow the ranges.', '候选组合超过 250,000 对，请缩小范围。'),
    )
    return
  }
  load(-1, next)
  $('batch').close()
}
