// Run from the repository root with no other browser tests running.
// No mocked clock here. Sample successive animation frame timestamps and the
// time spent inside the game's render callback, including simulation and HUD.
import { chromium } from 'playwright'
import { fixture } from '../tests/fixture.js'
import { setSeed } from '../tests/play.js'
import { course } from '../tests/course.js'
import { interpolate, run } from '../public/js/clock.js'

function motion(fps) {
  const game = run(course.seed)
  const lane = game.state.lanes[0]
  const rounded = new Set(), smooth = new Set()
  for (let i = 0; i < fps * 5; i++) {
    const f = game.frame(i * 1000 / fps, 0)
    if (i < fps * 4) continue
    rounded.add(Math.floor(lane.x))
    smooth.add(interpolate(lane.px, lane.x, f))
  }
  return { fps, integerX: rounded.size, interpolatedX: smooth.size }
}

function collect() {
  const next = window.requestAnimationFrame.bind(window)
  window.samples = []
  window.requestAnimationFrame = callback => next(ms => {
    const start = performance.now()
    callback(ms)
    if (!document.querySelector('#game').hidden) window.samples.push([ms, performance.now() - start])
  })
}

async function measure(browser, url, width, height, dpr) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: dpr, hasTouch: dpr > 1 })
  try {
    await page.addInitScript(collect)
    await page.addInitScript(setSeed, course.seed)
    await page.goto(url)
    await page.click('#start')
    await page.waitForFunction(() => document.getElementById('air').textContent === '100%')
    await page.keyboard.down('Space')
    await page.keyboard.down('ArrowDown')
    await page.waitForTimeout(550)
    await page.keyboard.up('ArrowDown')
    await page.keyboard.down('ArrowLeft')
    await page.waitForTimeout(500)
    await page.keyboard.up('ArrowLeft')
    await page.waitForTimeout(4000)
    const samples = await page.evaluate(() => window.samples)
    const actual = samples.filter(([ms]) => ms > samples[0][0] + 2100)
    const intervals = actual.slice(1).map(([ms], i) => ms - actual[i][0])
    if (intervals.length < 2) throw new Error('Partida pausada ou sem quadros.')
    const p95 = values => +values.toSorted((a, b) => a - b)[Math.ceil(.95 * values.length) - 1].toFixed(2)
    return {
      viewport: width + '×' + height + ' @' + dpr, frames: actual.length,
      fps: +(intervals.length * 1000 / (actual.at(-1)[0] - actual[0][0])).toFixed(1),
      p95IntervalMs: p95(intervals), p95CallbackMs: p95(actual.map(([, duration]) => duration)),
      above25ms: intervals.filter(gap => gap > 25).length,
    }
  } finally { await page.close() }
}

console.table([30, 60, 90, 120, 144].map(motion))
const app = await fixture({ dev: true })
let browser
try {
  browser = await chromium.launch()
  console.log('Chromium ' + browser.version())
  for (const [width, height, dpr] of [[1366, 768, 1], [390, 844, 2], [844, 390, 2]]) {
    console.log(await measure(browser, app.url, width, height, dpr))
  }
} finally {
  await browser?.close()
  await app.close()
}
