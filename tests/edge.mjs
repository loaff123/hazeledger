import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { solve, bounds } from '../engine.mjs'
import { examples } from '../examples.mjs'
const windows = JSON.parse(readFileSync('results/windows.json', 'utf8'))
assert.equal(Object.keys(windows).length, 376)
for (const [k, stamp] of [
  '2023-09-15T23:00Z',
  '2023-06-09T11:00Z',
  '2023-01-10T11:00Z',
].entries()) {
  const ex = examples[k]
  assert.deepEqual(windows[stamp], ex.observed)
  assert.deepEqual(
    ex.hours,
    ex.observed.map((v) => [Math.max(0, v - 10), v + 10]),
  )
}
const { hours } = examples[0]
for (const bad of [
  undefined,
  null,
  {},
  [],
  { hours: null },
  { hours, extra: 1 },
  { hours: hours.slice(1) },
  { hours: hours.concat([[1, 1]]) },
  { hours: Array(12).fill([0, 10000]) },
  { hours: new Array(12) },
])
  assert.throws(() => solve(bad))
for (const h of [
  null,
  [],
  [-1, 0],
  ['0', 0],
  [1, 0],
  [0, 1.2],
  [5, 10001],
  [0, Infinity],
  [0, NaN],
  [0, null],
  [1, 2, 3],
]) {
  assert.throws(() => solve({ hours: [h, ...hours.slice(1)] }))
}
const r = solve({ hours })
assert(r.missLow && r.missHigh)
assert.equal(r.histories, '7355827511386641')
assert.equal(r.pairs, 441)
assert.equal(r.min.value.toFixed(5), '11.37613')
assert.equal(r.max.value.toFixed(5), '13.49346')
const partial = { hours: hours.map(([x, y], i) => (i === 0 ? [0, 300] : [x, x])) }
const { min, max } = bounds(partial)
assert(min.values[0] === 0 && max.values[0] === 300)
// A sole flexible reading cannot supply both global extremes at once.
const one = solve({ hours: [...Array(11).fill([90, 90]), [0, 180]] })
assert(one.min.values[11] > 0 && one.max.values[11] < 180)
console.log('Boundary, archive and malformed input checks passed')
