// Independent exhaustive oracle. Visit each complete history, then classify it.
// This does not group histories by extrema or infer any optimum from monotonicity.
import assert from 'node:assert/strict'
import { solve } from '../engine.mjs'

const seed = 0xa152b
let state = seed
function draw(n) {
  state = (Math.imul(1664525, state) + 1013904223) >>> 0
  return Math.floor((state / 2 ** 32) * n)
}

function factor(values) {
  const low = Math.min(...values)
  const high = Math.max(...values)
  if (high === 0 || low === high) return [1, 1]
  return low * 2 <= high ? [1, 2] : [low, high]
}

// Multiply all 12 weights by q^11. Cache only the power vectors, never scores.
const powers = new Map()
function score(values, [p, q] = factor(values)) {
  const key = p * 20001 + q
  let coeff = powers.get(key)
  if (!coeff) {
    const weights = values.map((_, age) => BigInt(p) ** BigInt(age) * BigInt(q) ** BigInt(11 - age))
    coeff = { weights, d: weights.reduce((x, y) => x + y) }
    powers.set(key, coeff)
  }
  let n = 0n
  for (let i = 0; i < 12; ++i) n += BigInt(values[i]) * coeff.weights[i]
  return { n, d: coeff.d }
}
function compare(x, y) {
  return x.n * y.d - y.n * x.d
}
function update(bounds, s) {
  if (!bounds.min || compare(s, bounds.min) < 0n) bounds.min = s
  if (!bounds.max || compare(s, bounds.max) > 0n) bounds.max = s
}

const stats = { seed, boxes: 0, histories: 0, lowMisses: 0, highMisses: 0 }
function oracle(hours) {
  const all = {},
    corners = {},
    endpoints = {},
    fixed = {}
  const values = []
  const midpoint = factor(hours.map(([lo, hi]) => lo + hi))
  let histories = 0
  function visit(i, corner, allLow, allHigh) {
    if (i === 12) {
      ++histories
      const s = score(values)
      update(all, s)
      if (corner) update(corners, s)
      if (allLow || allHigh) update(endpoints, s)
      update(fixed, score(values, midpoint))
      return
    }
    const [lo, hi] = hours[i]
    for (let v = lo; v <= hi; ++v) {
      values[i] = v
      visit(i + 1, corner && (v === lo || v === hi), allLow && v === lo, allHigh && v === hi)
    }
  }
  visit(0, true, true, true)
  return { all, corners, endpoints, fixed, midpoint, histories }
}

function verify(hours, r, ref) {
  assert.equal(r.histories, String(ref.histories))
  assert.equal(r.missLow, compare(ref.corners.min, ref.all.min) > 0n)
  assert.equal(r.missHigh, compare(ref.corners.max, ref.all.max) < 0n)
  for (const key of ['all', 'corners', 'endpoints', 'fixed']) {
    for (const side of ['min', 'max']) {
      const { n, d, value, weight, values } = (key === 'all' ? r : r[key])[side]
      assert.equal(typeof n, 'string')
      assert.equal(typeof d, 'string')
      assert(BigInt(d) > 0n)
      const reported = { n: BigInt(n), d: BigInt(d) }
      assert.equal(compare(reported, ref[key][side]), 0n, key + ' ' + side)
      assert(Math.abs(value - Number(n) / Number(d) / 10) < 1e-10)
      assert.equal(values.length, 12)
      for (let i = 0; i < 12; ++i) {
        const [lo, hi] = hours[i]
        assert(Number.isInteger(values[i]) && values[i] >= lo && values[i] <= hi)
        if (key === 'corners') assert(values[i] === lo || values[i] === hi)
      }
      if (key === 'endpoints') assert([0, 1].some((k) => hours.every((h, i) => values[i] === h[k])))
      const f = key === 'fixed' ? ref.midpoint : factor(values)
      assert(Math.abs(weight - f[0] / f[1]) < 1e-14)
      assert.equal(
        compare(reported, score(values, f)),
        0n,
        'witness must attain its reported value',
      )
    }
  }
}

function check(hours) {
  const reference = oracle(hours)
  const r = solve({ hours: structuredClone(hours) })
  try {
    verify(hours, r, reference)
  } catch (error) {
    console.error('Failing box', stats.boxes, JSON.stringify(hours))
    throw error
  }
  stats.boxes++
  stats.histories += reference.histories
  stats.lowMisses += Number(r.missLow)
  stats.highMisses += Number(r.missHigh)
  return r
}

const box = (fn) => Array.from({ length: 12 }, (_, i) => fn(i))
for (const x of [0, 1, 10000]) check(box(() => [x, x]))
check(box((i) => (i === 1 ? [49, 51] : [100, 100])))
check(box((i) => (i === 1 ? [0, 1] : [0, 0])))
check(box((i) => (i === 0 ? [9, 14] : [5, 5])))

// The oldest reading changes its own weight. Both extrema need interior values.
const trap = box((i) => (i === 11 ? [0, 30] : [10, 10]))
const r = check(trap)
assert(r.missLow && r.missHigh)
assert.equal(r.min.values[11], 9)
assert.equal(r.max.values[11], 12)
const tampered = structuredClone(r)
tampered.min.values[11] = 10
tampered.min.weight = 1
assert.throws(() => verify(trap, tampered, oracle(trap)), /witness must attain/)

for (let t = 0; t < 600; ++t) {
  const center = 1 + draw(4998)
  const hours = box((i) => {
    const v = [
      draw(5),
      center * (1 + (i % 2)),
      center,
      9990 + draw(6),
      draw(9997),
      center + draw(3),
    ][t % 6]
    return [v, v]
  })
  const slots = Array.from(hours.keys())
  const k = 1 + draw(6)
  for (let j = 0; j < k; ++j) {
    const [i] = slots.splice(draw(slots.length), 1)
    hours[i][1] += 1 + draw(3)
  }
  check(hours)
}
const large = check(box((i) => [87 + (i % 3), 89 + (i % 3)]))
assert.equal(large.histories, '531441')
console.log(JSON.stringify({ ...stats, largest: large.histories, seeded: 600 }))
