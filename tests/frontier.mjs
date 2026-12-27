// Cross-check real windows by keeping four states for each partial history:
// neither extremum, only the low, only the high, or both. No cheapest
// correction rule. A linear objective needs only the ends of each state.
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { bounds } from '../engine.mjs'
const windows = JSON.parse(readFileSync('results/windows.json'))
function verify(hours) {
  const got = bounds({ hours })
  let minOK = false,
    maxOK = false
  const L = hours.map((h) => h[0]),
    U = hours.map((h) => h[1])
  for (let p = Math.min(...L); p <= Math.min(...U); p++) {
    for (let q = Math.max(p, ...L); q <= Math.max(...U); q++) {
      const w = p * 2 < q ? [1n, 2n] : p === q ? [1n, 1n] : [BigInt(p), BigInt(q)]
      let low = [0n],
        high = [0n],
        den = 0n
      for (let i = 0; i < 12; i++) {
        const left = Math.max(L[i], p),
          right = Math.min(U[i], q)
        const weight = w[0] ** BigInt(i) * w[1] ** BigInt(11 - i)
        den += weight
        const a = [],
          b = []
        const options = new Set([left, right, Math.max(left, p + 1), Math.min(right, q - 1)])
        for (const x of options) {
          if (x < left || x > right) continue
          const bit = (x === p ? 1 : 0) | (x === q ? 2 : 0),
            cost = weight * BigInt(x)
          for (let j = 0; j < 4; j++)
            if (low[j] !== undefined) {
              const k = j | bit
              if (a[k] === undefined || a[k] > low[j] + cost) a[k] = low[j] + cost
              if (b[k] === undefined || b[k] < high[j] + cost) b[k] = high[j] + cost
            }
        }
        low = a
        high = b
      }
      if (low[3] === undefined) continue
      const d1 = low[3] * BigInt(got.min.d) - den * BigInt(got.min.n)
      const d2 = high[3] * BigInt(got.max.d) - den * BigInt(got.max.n)
      assert(d1 >= 0n && d2 <= 0n)
      minOK ||= d1 === 0n
      maxOK ||= d2 === 0n
    }
  }
  assert(minOK && maxOK)
}
for (const x of Object.values(windows)) verify(x.map((v) => [Math.max(0, v - 10), v + 10]))
console.log('Independent four-state DP passed', Object.keys(windows).length, 'windows')
