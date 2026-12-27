import { readFileSync } from 'node:fs'
import { solve } from '../engine.mjs'
const windows = JSON.parse(readFileSync('results/windows.json', 'utf8'))
const summary = {},
  rows = []
for (const [stamp, x] of Object.entries(windows)) {
  const r = solve({ hours: x.map((v) => [Math.max(0, v - 10), v + 10]) })
  const row = { stamp, min: r.min.value, max: r.max.value }
  for (const key of ['endpoints', 'fixed', 'corners']) {
    const t = (summary[key] ??= {
      low: 0,
      high: 0,
      either: 0,
      largestMiss: 0,
      afterTruncation: 0,
      bothEqual: 0,
    })
    const c = r[key]
    const low = BigInt(c.min.n) * BigInt(r.min.d) > BigInt(r.min.n) * BigInt(c.min.d)
    const high = BigInt(c.max.n) * BigInt(r.max.d) < BigInt(r.max.n) * BigInt(c.max.d)
    t.low += Number(low)
    t.high += Number(high)
    t.either += Number(low || high)
    const tenth = (y) => BigInt(y.n) / BigInt(y.d)
    t.afterTruncation += Number(tenth(c.min) > tenth(r.min) || tenth(c.max) < tenth(r.max))
    const eq = (a, b) => BigInt(a.n) * BigInt(b.d) === BigInt(b.n) * BigInt(a.d)
    t.bothEqual += Number(eq(c.min, r.min) && eq(c.max, r.max))
    const gap = Math.max(low ? c.min.value - r.min.value : 0, high ? r.max.value - c.max.value : 0)
    if (gap > t.largestMiss) {
      t.largestMiss = gap
      t.stamp = stamp
    }
    row[key] = [c.min.value, c.max.value, low, high]
  }
  rows.push(row)
}
for (const entry of Object.values(summary))
  entry.coversWithExcess = rows.length - entry.bothEqual - entry.either
console.log(JSON.stringify({ summary, rows }, null, 2))
