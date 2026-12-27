import { readFileSync, statSync } from 'node:fs'
import { isDeepStrictEqual } from 'node:util'
import { solve } from './engine.mjs'
import { examples } from './examples.mjs'

function read(path) {
  if (!path || !statSync(path).isFile() || statSync(path).size > 1000000)
    throw Error('Expected a JSON file up to 1 MB')
  return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(readFileSync(path)))
}
function main([mode, path, ...extra]) {
  if (extra.length) throw Error('Unexpected arguments')
  if (!mode) {
    const x = examples[0],
      r = solve({ hours: x.hours })
    console.log(x.description)
    for (const [label, y] of [
      ['Uniform endpoints', r.endpoints],
      ['Fixed weight', r.fixed],
      ['All corners', r.corners],
      ['Exact search', r],
    ]) {
      console.log(label.padEnd(20), y.min.value.toFixed(5), y.max.value.toFixed(5))
    }
    console.log(r.histories, 'histories,', r.pairs, 'candidate pairs')
    console.log('Extremal scenarios in µg/m³, newest first')
    for (const y of [r.min, r.max]) console.log(y.values.map((v) => (v / 10).toFixed(1)).join(', '))
    return
  }
  if (mode === '--verify') {
    const r = read(path)
    if (!isDeepStrictEqual(r, solve(r.input))) throw Error('Report differs from replay')
    console.log('Verified bounds, witnesses and baselines')
    return
  }
  if (mode === '--json')
    return console.log(
      JSON.stringify(solve(path ? read(path) : { hours: examples[0].hours }), null, 2),
    )
  throw Error('Usage: node cli.mjs [--json [input.json] | --verify report.json]')
}
try {
  main(process.argv.slice(2))
} catch (e) {
  console.error(e instanceof SyntaxError ? 'Invalid JSON' : e.message)
  process.exitCode = 1
}
