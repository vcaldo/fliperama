import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { fixture } from '../tests/fixture.js'
import { prepare, pilot } from '../tests/play.js'

const fps = 60, frames = 708, intro = 39
const output = fileURLToPath(new URL('.', import.meta.url))
const dir = await mkdtemp(join(tmpdir(), 'submare-demo-'))
const app = await fixture({ dev: true })
let browser
try {
  browser = await chromium.launch()
  const context = await browser.newContext({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 })
  const page = await context.newPage()
  await prepare(page)
  await page.goto(app.url)
  await page.waitForSelector('#start:enabled')
  await page.evaluate(async () => {
    await Promise.all([...document.images].map(img => img.decode()))
    await document.fonts.ready
  })
  const fly = pilot(page)
  for (let i = 0; i < frames; i++) {
    if (i === intro) await page.click('#start')
    // Cut the first 1.44 s of stationary refilling. The entire subsequent
    // rescue runs at normal speed, including the return and level change.
    if (i >= intro) await fly(1440 + Math.round((i - intro) * 1000 / fps))
    else if (i) await page.clock.fastForward(17)
    if (i === 418) assert.equal(await page.textContent('#crew'), '5/6')
    if (i === 505) assert.equal(await page.textContent('#crew'), '6/6')
    await page.screenshot({ path: join(dir, String(i).padStart(4, '0') + '.png') })
  }
  assert.equal(await page.textContent('#stage'), '2')
  assert.equal(await page.textContent('#score'), '001520')
  assert.equal(await page.textContent('#rescued'), '6')
  await context.close()
  await browser.close()
  const encode = (name, args) => execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(fps),
    '-i', join(dir, '%04d.png'), '-an', ...args, join(output, name)], { stdio: 'inherit' })
  encode('demo.mp4', ['-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-pix_fmt', 'yuv420p', '-movflags', '+faststart'])
  encode('demo.gif', ['-filter_complex',
    'fps=25,scale=640:360:flags=lanczos,split[a][b];[a]palettegen[p];' +
    '[b][p]paletteuse=dither=bayer:bayer_scale=3:diff_mode=rectangle', '-loop', '0'])
  console.log('Submaré · 6 resgates · 1520 pontos · nível 2 · ' + frames / fps + ' s')
} finally {
  await browser?.close()
  await app.close()
  await rm(dir, { recursive: true, force: true, maxRetries: 3 })
}
