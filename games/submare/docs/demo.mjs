import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { fixture } from '../tests/fixture.js'
import { prepare, pilot } from '../tests/play.js'
import { boatCourse, course, tour } from '../tests/course.js'

const fps = 60, intro = 4, duration = 18
const reference = 'a3cc9ea3ca7d4c901483b314ac73f503b705fd92'
const output = fileURLToPath(new URL('.', import.meta.url))
const dir = await mkdtemp(join(tmpdir(), 'submare-demo-'))
const app = await fixture({ dev: true })
const frames = name => join(dir, name + '-%04d.png')
const frame = (name, i) => frames(name).replace('%04d', String(i).padStart(4, '0'))
const encode = (...args) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args], { cwd: output, stdio: 'inherit' })
const video = ['-an', '-c:v', 'libx264', '-preset', 'slow', '-crf', '15', '-pix_fmt', 'yuv420p', '-movflags', '+faststart']
let browser

async function record(name, route, rate, count, offset = 0) {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } })
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  if (name === 'antes') {
    // Serve only the old client. Both runs use the same local dev identity,
    // keyboard input, seed and clock. No checkout or connection to GitHub.
    await page.route('**/games/submare/**', request => {
      const path = new URL(request.request().url()).pathname.slice('/games/submare/'.length)
      if (path.startsWith('api/')) return request.continue()
      const file = path ? 'public/' + path : 'game.html'
      const body = execFileSync('git', ['show', reference + ':games/submare/' + file], { maxBuffer: 4 << 20 })
      const type = { html: 'text/html', js: 'text/javascript', css: 'text/css', mp3: 'audio/mpeg',
        png: 'image/png', webp: 'image/webp', woff2: 'font/woff2' }[file.split('.').pop()]
      return request.fulfill({ contentType: type, body })
    })
  }
  try {
    await prepare(page, route.seed)
    await page.goto(app.url)
    await page.waitForSelector('#start:enabled')
    await page.evaluate(async () => {
      await Promise.all([...document.images].map(img => img.decode()))
      await document.fonts.ready
    })
    // The old title runs CSS animations on a separate compositor clock.
    // Wait until all bubbles are paused before sampling the first frame.
    const bubbles = name === 'antes' && await page.evaluateHandle(async () => {
      const animations = document.querySelector('#bubbles').getAnimations({ subtree: true })
      for (const animation of animations) animation.pause()
      await Promise.all(animations.map(animation => animation.ready))
      return animations
    })
    if (bubbles) assert.equal(await bubbles.evaluate(animations => animations.length), 19)
    const fly = pilot(page, route.inputs)
    const start = route === course ? intro * rate : 0
    const ms = i => Math.round(i * 1000 / rate)
    for (let i = 0; i < count; i++) {
      if (i === start) await page.click('#start')
      if (i >= start) await fly(offset + ms(i - start))
      else if (i) await page.clock.fastForward(ms(i) - ms(i - 1))
      if (bubbles && i < start) {
        await bubbles.evaluate((animations, time) => {
          for (const animation of animations) animation.currentTime = time
        }, ms(i))
      }
      if (route === course && i === start + 8 * rate) assert.equal(await page.textContent('#crew'), '5/6')
      if (route === course && i === start + 8.5 * rate) assert.equal(await page.textContent('#crew'), '6/6')
      await page.screenshot({ path: frame(name, i) })
    }
    assert.deepEqual(errors, [])
    if (route === course) {
      assert.equal(await page.textContent('#stage'), '2')
      assert.equal(await page.textContent('#score'), '001520')
      assert.equal(await page.textContent('#rescued'), '6')
    } else if (route === tour) assert.equal(await page.textContent('#stage'), '9')
    else assert.equal(await page.textContent('#lives'), '3')
    console.log(name, count, 'quadros', rate, 'fps')
  } finally { await page.close() }
}

function gif(name, source, rate, filter) {
  encode('-framerate', String(rate), '-i', frames(source), '-filter_complex', filter +
    'fps=25,scale=640:360:flags=area,split[a][b];[a]palettegen=reserve_transparent=0[p];' +
    '[b][p]paletteuse=dither=none:diff_mode=rectangle', '-loop', '0', name + '.gif')
}

try {
  browser = await chromium.launch()
  await record('demo', course, fps, duration * fps)
  encode('-framerate', String(fps), '-i', frames('demo'), ...video, 'demo.mp4')
  gif('abertura', 'demo', fps, 'trim=end=4,')
  gif('resgate', 'demo', fps, 'trim=start=6:end=16,setpts=PTS-STARTPTS,')
  // Only the card shortens the title and initial refill. Continuous play from
  // the first dive through the sixth disembarkation and the next level.
  gif('demo', 'demo', fps, 'split[c][d];[c]trim=start=1.6:end=2.4,setpts=PTS-STARTPTS[e];' +
    '[d]trim=start=5.52:end=16.72,setpts=PTS-STARTPTS[f];[e][f]concat=n=2:v=1:a=0,')
  await record('partida', tour, 25, 150, 7920 * 16)
  gif('partida', 'partida', 25, '')
  await record('patrulha', boatCourse, 25, 150, 940 * 16)
  gif('patrulha', 'patrulha', 25, '')
  if (process.argv.includes('--comparar')) {
    await record('antes', course, 30, duration * 30)
    encode('-framerate', '30', '-i', frames('antes'), '-framerate', String(fps), '-i', frames('demo'),
      '-filter_complex', '[1:v]fps=30[right];[0:v][right]hstack', ...video, 'comparacao.mp4')
  }
} finally {
  await browser?.close()
  await app.close()
  await rm(dir, { recursive: true, force: true, maxRetries: 3 })
}
