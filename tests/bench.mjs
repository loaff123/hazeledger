import { spawnSync } from 'node:child_process'
import { cpus } from 'node:os'
import assert from 'node:assert/strict'
import { bounds, baseline } from '../engine.mjs'
const method = process.argv[2]
if (!method) {
  console.log(process.version, process.platform, process.arch, cpus()[0].model)
  for (const m of ['endpoints', 'fixed', 'corners', 'exact']) {
    const run = spawnSync(process.execPath, [process.argv[1], m], {
      timeout: 15000,
      encoding: 'utf8',
    })
    if (run.status !== 0) throw Error(run.stderr || 'timeout')
    console.log(run.stdout.trim())
  }
} else {
  const input = { hours: Array.from({ length: 12 }, (_, i) => [140 + i * 4, 590 + i * 4]) }
  const start = performance.now()
  const r = method === 'exact' ? bounds(input) : baseline(input, method)
  const ms = performance.now() - start,
    peakKiB = process.resourceUsage().maxRSS
  console.log(
    JSON.stringify({
      method,
      ms,
      peakKiB,
      pairs: r.pairs,
      histories: r.histories,
      min: r.min.value,
      max: r.max.value,
    }),
  )
  assert(ms < 5000 && peakKiB < 262144)
  if (method === 'exact') assert(r.pairs >= 100000)
}
