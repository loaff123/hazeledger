const length = 12
const tick = (x) => Number.isInteger(x) && x >= 0 && x <= 10000
const compare = (a, b) => a.n * b.d - b.n * a.d
function validate(input) {
  if (
    !input ||
    typeof input !== 'object' ||
    Array.isArray(input) ||
    Object.keys(input).length !== 1 ||
    !Object.hasOwn(input, 'hours')
  )
    throw TypeError('Provide only hours')
  const { hours } = input
  if (!Array.isArray(hours) || hours.length !== length)
    throw RangeError('Expected 12 hours, newest first')
  for (const h of hours) {
    if (!Array.isArray(h) || h.length !== 2 || !tick(h[0]) || !tick(h[1]) || h[0] > h[1])
      throw RangeError('Expected ordered integer pairs from 0 to 10000')
  }
  const lo = hours.map((h) => h[0]),
    hi = hours.map((h) => h[1])
  const m0 = Math.min(...lo),
    m1 = Math.min(...hi),
    M0 = Math.max(...lo),
    M1 = Math.max(...hi)
  let pairs = 0
  for (let m = m0; m <= m1; m++) pairs += M1 - Math.max(m, M0) + 1
  if (pairs > 250000) throw RangeError('More than 250000 candidate pairs. Narrow the intervals.')
  return { lo, hi, m0, m1, M0, M1, pairs }
}

// Multiply every weight by the same denominator q^11. No rounding
// participates in ordering or the endpoint miss tests.
function weights(m, M) {
  let p = m,
    q = M
  if (!M || m === M) {
    p = 1
    q = 1
  } else if (2 * m <= M) {
    p = 1
    q = 2
  }
  const v = new Array(length)
  let d = 0n,
    r = 1n,
    s = 1n
  for (let i = 0; i < length; i++) {
    v[i] = r
    r *= BigInt(p)
  }
  for (let i = length - 1; i >= 0; i--) {
    v[i] *= s
    s *= BigInt(q)
    d += v[i]
  }
  return { v, d, weight: p / q }
}
const half = weights(1, 2)
function evaluate(values, w) {
  const { v, d, weight } = w ?? weights(Math.min(...values), Math.max(...values))
  let n = 0n
  for (let i = 0; i < length; i++) n += v[i] * BigInt(values[i])
  return { n, d, values, weight }
}
function present({ n, d, weight, values }) {
  return {
    n: String(n),
    d: String(d),
    weight,
    values: values.slice(),
    value: Number(n) / Number(d) / 10,
  }
}
function range(a, b) {
  if (compare(a, b) > 0n) [a, b] = [b, a]
  return { min: present(a), max: present(b) }
}
export function baseline(input, mode) {
  const { lo, hi } = validate(input)
  if (mode === 'endpoints') return range(evaluate(lo), evaluate(hi))
  if (mode === 'fixed') {
    const sums = lo.map((l, i) => l + hi[i])
    const w = weights(Math.min(...sums), Math.max(...sums))
    return range(evaluate(lo, w), evaluate(hi, w))
  }
  if (mode !== 'corners') throw Error('Unknown baseline')
  let min, max
  function visit(i, x) {
    if (i === length) {
      const row = evaluate(x.slice())
      if (!min || compare(row, min) < 0n) min = row
      if (!max || compare(row, max) > 0n) max = row
      return
    }
    x[i] = lo[i]
    visit(i + 1, x)
    if (hi[i] !== lo[i]) {
      x[i] = hi[i]
      visit(i + 1, x)
    }
  }
  visit(0, [])
  return range(min, max)
}

export function bounds(input) {
  const { lo, hi, m0, m1, M0, M1, pairs } = validate(input)
  let min, max
  const a = lo.slice(),
    b = hi.slice()
  for (let m = m0; m <= m1; m++) {
    // Clipped lower endpoints attain m, upper endpoints attain M.
    // Force the other extreme at the smallest weighted change, excluding
    // the sole carrier of the first extreme if that change would erase it.
    let countMin = 0
    for (let i = 0; i < length; i++) {
      a[i] = Math.max(m, lo[i])
      if (a[i] === m) countMin++
    }
    for (let M = Math.max(m, M0); M <= M1; M++) {
      const { v, d, weight } = 2 * m <= M && M > 0 ? half : weights(m, M)
      let countMax = 0
      for (let i = 0; i < length; i++) {
        b[i] = Math.min(M, hi[i])
        if (b[i] === M) countMax++
      }
      let up,
        down,
        raise,
        lower,
        na = 0n,
        nb = 0n
      for (let i = 0; i < length; i++) {
        const u = v[i]
        na += BigInt(a[i]) * u
        nb += BigInt(b[i]) * u
        if (hi[i] >= M && (M === m || a[i] !== m || countMin > 1)) {
          const change = BigInt(M - a[i]) * u
          if (up === undefined || change < up) {
            up = change
            raise = i
          }
        }
        if (lo[i] <= m && (M === m || b[i] !== M || countMax > 1)) {
          const change = BigInt(b[i] - m) * u
          if (down === undefined || change < down) {
            down = change
            lower = i
          }
        }
      }
      if (up === undefined || down === undefined) continue
      na += up
      nb -= down
      if (!min || na * min.d < min.n * d) {
        min = { n: na, d, weight, values: a.slice() }
        min.values[raise] = M
      }
      if (!max || nb * max.d > max.n * d) {
        max = { n: nb, d, weight, values: b.slice() }
        max.values[lower] = m
      }
    }
  }
  const histories = lo.reduce((n, x, i) => n * BigInt(hi[i] - x + 1), 1n)
  return { histories: String(histories), pairs, ...range(min, max) }
}

export function solve(input) {
  const result = bounds(input),
    corners = baseline(input, 'corners')
  return {
    input: { hours: input.hours.map((h) => h.slice()) },
    ...result,
    corners,
    endpoints: baseline(input, 'endpoints'),
    fixed: baseline(input, 'fixed'),
    missLow:
      BigInt(result.min.n) * BigInt(corners.min.d) < BigInt(corners.min.n) * BigInt(result.min.d),
    missHigh:
      BigInt(result.max.n) * BigInt(corners.max.d) > BigInt(corners.max.n) * BigInt(result.max.d),
  }
}
