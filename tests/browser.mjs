import { createServer } from 'node:http'
import { readFileSync, mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { examples } from '../examples.mjs'
const path = process.env.CAPTURE
mkdirSync(path, { recursive: true })
const root = process.env.STATIC_ROOT
const types = { html: 'text/html', css: 'text/css', mjs: 'text/javascript' }
const files = ['index.html', 'app.mjs', 'style.css', 'engine.mjs', 'examples.mjs']
const server = createServer((req, res) => {
  const name = req.url === '/hazeledger/' ? 'index.html' : req.url.slice('/hazeledger/'.length)
  if (!req.url.startsWith('/hazeledger/') || !files.includes(name)) {
    res.writeHead(404).end()
    return
  }
  res.writeHead(200, { 'content-type': types[name.split('.').at(-1)] + '; charset=utf-8' })
  res.end(readFileSync(root + '/' + name))
})
if (!process.argv[2]) await new Promise((done) => server.listen(0, '127.0.0.1', done))
const url = process.argv[2] ?? 'http://127.0.0.1:' + server.address().port + '/hazeledger/'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM ?? '/usr/bin/chromium',
})
console.log('Chromium', browser.version(), url)
try {
  for (const width of [1280, 390, 320]) {
    const mobile = width < 500
    const page = await browser.newPage({
      viewport: { width, height: 850 },
      hasTouch: mobile,
      isMobile: mobile,
    })
    page.setDefaultTimeout(6000)
    const errors = [],
      seen = new Set()
    page.on('requestfailed', (r) => errors.push(r.url()))
    page.on('response', (r) => {
      if (r.status() >= 400 || !r.url().startsWith(url)) errors.push(r.url())
      seen.add(r.url().slice(url.length) || 'index.html')
    })
    page.on('console', (m) => {
      if (['error', 'warning'].includes(m.type())) errors.push(m.text())
    })
    page.on('pageerror', (e) => errors.push(e.message))
    const el = (s) => page.locator(s)
    const txt = (s) => el(s).innerText()
    const hit = (s) => (mobile ? el(s).tap() : el(s).click())
    const snap = async (name) => {
      assert(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        'overflow ' + width + ' ' + name,
      )
      await page.screenshot({ path: path + '/' + width + '-' + name + '.png', fullPage: true })
    }
    const axe = async () => {
      const violations = await page.evaluate(async () =>
        (await window.axe.run()).violations.map((v) => [
          v.id,
          v.impact,
          v.nodes.map((n) => n.target),
        ]),
      )
      if (violations.length) console.log(width, JSON.stringify(violations))
      assert.deepEqual(
        violations.filter((v) => ['serious', 'critical'].includes(v[1])),
        [],
      )
    }
    const save = async (name) => {
      const [d] = await Promise.all([page.waitForEvent('download'), hit('#download')])
      const f = path + '/' + width + '-' + name + '.json'
      await d.saveAs(f)
      return JSON.parse(readFileSync(f))
    }
    await page.goto(url)
    await el('#bars button').first().waitFor()
    assert.deepEqual([...seen].sort(), [...files].sort())
    await page.reload()
    await el('#bars button').first().waitFor()
    assert.equal(await el('html').getAttribute('lang'), 'en')
    assert.equal(await txt('#range'), '11.376 – 13.493')
    assert.match(await txt('#gap'), /0.11543/)
    assert.equal(await txt('#value'), '8.3')
    assert.match(await txt('#truncated'), /11.3 – 13.4.*11.4 – 13.4/)
    await snap('demo')
    await page.addScriptTag({ path: createRequire(import.meta.url).resolve('axe-core/axe.min.js') })
    await axe()
    await page.keyboard.press('Tab')
    assert(await el('#guide').evaluate((e) => e === document.activeElement))
    await page.keyboard.press('Enter')
    await el('#method').waitFor()
    await page.keyboard.press('Escape')
    assert.deepEqual((await save('baldwin')).input.hours, examples[0].hours)
    await hit('#maximum')
    await hit('#bars button[value="3"]')
    assert.equal(await txt('#value'), '7.9')
    await el('#bars button[value="3"]').focus()
    await page.keyboard.press('ArrowLeft')
    assert.equal(await txt('#value'), '12.7')
    await hit('#lang')
    assert.equal(await el('html').getAttribute('lang'), 'zh-CN')
    await snap('zh')
    await axe()
    await hit('#lang')
    await el('#case').selectOption('2')
    assert.match(await txt('#verdict'), /reach both/)
    assert.equal((await save('control')).missHigh, false)
    await el('#case').selectOption('3')
    await hit('#bars button[value="11"]')
    const single = await save('single')
    assert.equal(single.histories, '301')
    await el('#lo').fill('44.5')
    await hit('#apply')
    assert.match(await txt('#invalid'), /Lower/)
    await el('#lo').fill('10.0')
    await el('#hi').fill('10.0')
    await hit('#apply')
    assert.equal(await txt('#range'), '10.000 – 10.000')
    assert.equal((await save('edit')).histories, '1')
    await el('#file').setInputFiles('results/damaged.json')
    await el('#error').waitFor({ state: 'visible' })
    assert.match(await txt('#error'), /failed/)
    assert.equal(await txt('#range'), '10.000 – 10.000')
    await el('#file').setInputFiles(path + '/' + width + '-baldwin.json')
    await page.waitForFunction(() =>
      document.querySelector('#range').textContent.startsWith('11.376'),
    )
    await snap('restored')
    await hit('#bulk')
    await el('#matrix').fill('1,2')
    await hit('#replace')
    assert.match(await txt('#problem'), /12 rows/)
    await el('#matrix').fill('0,1000\n'.repeat(12))
    await hit('#replace')
    assert.match(await txt('#problem'), /250,000/)
    await el('#matrix').fill('1000\t1000\n'.repeat(12))
    await hit('#replace')
    assert.equal(await txt('#range'), '1000.000 – 1000.000')
    await snap('large')
    assert.deepEqual(errors, [])
    console.log(
      width,
      'OK reload, assets, two axe checks, four exports, corrupt import, restored intervals',
    )
    await page.close()
  }
} finally {
  await browser.close()
  server.close()
}
