import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { fixture } from '../tests/fixture.js'
import { airCourse, boatCourse, course, defeat, tour } from '../tests/course.js'
import { pilot, prepare } from '../tests/play.js'

const cwd = fileURLToPath(new URL('.', import.meta.url))
const output = fileURLToPath(new URL('capturas/', import.meta.url))
const app = await fixture({ dev: true })
const errors = []
let browser

async function session(viewport, route, work) {
  const page = await browser.newPage({ viewport, hasTouch: viewport.touch, isMobile: viewport.touch })
  page.on('pageerror', e => errors.push(e.message))
  try {
    await prepare(page, route.seed)
    await page.goto(app.url)
    await page.waitForSelector('#start:enabled')
    await page.evaluate(() => document.fonts.ready)
    await page.clock.fastForward(1000)
    const fly = pilot(page, route.inputs)
    const shot = name => page.screenshot({ path: output + name + viewport.suffix + '.png' })
    if (route === course) await shot('abertura')
    await page.click('#start')
    await work(page, async (tick, name) => {
      await fly(tick * 16)
      if (name) await shot(name)
    }, shot)
  } finally { await page.close() }
}

async function capture(viewport) {
  await session(viewport, course, async (page, at, shot) => {
    await at(160, 'mergulho')
    await at(184, 'resgate')
    await at(197, 'partida')
    await at(257, 'fundo')
    await at(312, 'quatro')
    await at(535, 'lotacao')
    assert.equal(await page.textContent('#crew'), '6/6')
    await at(566, 'retorno')
    await at(710, 'desembarque')
    await at(875, 'nivel')
    assert.equal(await page.textContent('#score'), '001520')
    await page.click('#pause')
    await shot('pausa')
  })
  await session(viewport, boatCourse, async (page, at) => {
    await at(1045, 'superficie')
    assert.equal(await page.textContent('#stage'), '3')
    await at(1190, 'colisao')
    await at(1380)
    assert.equal(await page.textContent('#lives'), '3')
  })
  await session(viewport, airCourse, async (page, at) => {
    await at(1764, 'ar-critico')
    assert.equal(await page.locator('.oxygen.low').count(), 1)
    await at(2190, 'sem-ar')
  })
  await session(viewport, { seed: defeat.seed, inputs: [[0, defeat.moves[0]]] }, async (page, at, shot) => {
    await at(1690, 'ultima-vida')
    assert.equal(await page.textContent('#lives'), '1')
    await at(defeat.ticks + 5)
    await page.getByText(/º no ranking/).waitFor()
    assert.equal(await page.textContent('#total'), '220 pontos')
    await shot('resultado')
  })
  // Stop firing to let the next shark enter beside three armed lanes.
  const inputs = [...airCourse.inputs.filter(([tick]) => tick < 710), [710, 0]]
  await session(viewport, { seed: airCourse.seed, inputs }, async (page, at) => {
    await at(940, 'nivel-1')
    assert.equal(await page.textContent('#stage'), '1')
  })
  // Both enemies are visible in each shot, including the first repeat at 9.
  await session(viewport, tour, async (page, at) => {
    const ticks = [1221, 2333, 2896, 4788, 5372, 6250, 7488, 7979]
    for (const [i, tick] of ticks.entries()) {
      const level = i + 2
      await at(tick, level === 9 ? 'combate' : 'nivel-' + level)
      assert.equal(await page.textContent('#stage'), String(level))
    }
  })
}

try {
  await mkdir(output, { recursive: true })
  browser = await chromium.launch()
  for (const [width, height, suffix] of [[960, 540, ''], [390, 844, '-celular']]) {
    await capture({ width, height, suffix, touch: !!suffix })
    for (const name of ['abertura', 'partida', 'superficie']) {
      const file = name + suffix + '.png'
      execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', 'antes/' + file, '-i', 'capturas/' + file,
        '-filter_complex', 'hstack', '-frames:v', '1', 'capturas/comparacao-' + file], { cwd })
    }
    console.log(width + ' × ' + height + ' OK')
  }
  await session({ width: 844, height: 390, touch: true, suffix: '-paisagem' }, course,
    async (_, at) => at(197, 'partida'))
  assert.deepEqual(errors, [])
} finally {
  await browser?.close()
  await app.close()
}
