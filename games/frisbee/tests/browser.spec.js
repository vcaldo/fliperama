import { readFile } from 'node:fs/promises'
import { test, expect } from '@playwright/test'
import { replay } from '../public/js/flight.js'

const base = '/games/frisbee/'
const pairs = JSON.parse(await readFile(new URL('../mensagens.json', import.meta.url), 'utf8'))
const name = "João D'Ávila"
const code = 'x'.repeat(43)
const sizes = [
  { width: 1366, height: 768 }, { width: 390, height: 844 }, { width: 844, height: 390 },
  { width: 375, height: 375 }, { width: 320, height: 568 }, { width: 568, height: 320 },
  { width: 500, height: 490 },
]
const phase = (page, value) => expect(page.locator('#game')).toHaveAttribute('data-phase', value)

async function tick(page, ms) {
  while (ms > 0) {
    await page.clock.fastForward(Math.min(100, ms))
    ms -= 100
  }
}

async function open(page) {
  await page.goto(base + '#code=' + code)
  await expect(page.locator('#start')).toBeEnabled()
  await page.evaluate(() => document.fonts.ready)
}

async function throwPlane(page) {
  await tick(page, 275)
  await page.keyboard.press('Space')
  await phase(page, 'angle')
  await tick(page, 275)
  await page.keyboard.press('Space')
  await phase(page, 'windup')
  await tick(page, 400)
  await phase(page, 'flight')
}

async function layout(page) {
  // WebKit can deliver the visualViewport resize one frame after the window.
  await expect.poll(() => page.evaluate(() => {
    const root = document.documentElement.style
    return ['height', 'width'].every(dimension =>
      Math.abs(parseFloat(root.getPropertyValue('--v' + dimension[0])) - visualViewport[dimension]) < 1)
  })).toBe(true)
  const values = await page.evaluate(() => {
    const rect = id => document.getElementById(id).getBoundingClientRect()
    const map = rect('map'), pitch = rect('pitch'), controls = rect('controls')
    const shown = [...document.querySelectorAll('#controls button')].map(button => button.getBoundingClientRect())
      .filter(r => r.width > 0)
    return {
      stacked: map.bottom <= pitch.top + .5 && pitch.bottom <= controls.top + .5 && pitch.height > 100,
      inside: shown.length > 0 && shown.every(r => r.left >= 0 && r.right <= innerWidth + 1 &&
        r.top >= controls.top && r.bottom <= innerHeight + 1 && r.height >= 40 && r.width >= 40),
      bars: ['speed-meter', 'angle-meter'].map(id => {
        const bar = rect(id)
        const target = document.querySelector('#' + id + ' .target').getBoundingClientRect()
        const marker = document.querySelector('#' + id + ' .marker').getBoundingClientRect()
        return {
          width: bar.width, height: bar.height,
          centered: Math.abs(bar.x + bar.width / 2 - target.x - target.width / 2) < .5 &&
            Math.abs(bar.y + bar.height / 2 - target.y - target.height / 2) < .5,
          travel: marker.x + marker.width / 2 - bar.x,
        }
      }),
    }
  })
  expect(values).toMatchObject({ stacked: true, inside: true })
  if (await page.locator('#throw-controls').isVisible()) {
    const [speed, angle] = values.bars
    for (const bar of values.bars) {
      expect(bar.width).toBeGreaterThan(4 * bar.height)
      expect(bar.centered).toBe(true)
    }
    expect(speed.width).toBeCloseTo(angle.width, 1)
    expect(speed.height).toBeCloseTo(angle.height, 1)
    if (await page.locator('#angle').isEnabled()) expect(speed.travel).toBeCloseTo(angle.travel, 1)
  }
}

test.beforeEach(async ({ page }) => {
  const time = new Date('2026-03-01T10:00:00Z')
  await page.clock.install({ time })
  await page.clock.pauseAt(new Date(time.getTime() + 1000))
  await page.addInitScript(seed => {
    Math.random = () => seed
    window.music = []
    const Audio = window.Audio
    window.Audio = function (src) {
      const track = new Audio(src)
      window.music.push(track)
      return track
    }
  }, 3.5 / pairs.length)
  // Even when BASE_URL is used, never exchange real credentials or publish a score.
  await page.route('**/api/telegram/session', route => route.fulfill({ json: { name } }))
  await page.route('**/api/telegram/scores', route => route.fulfill({ json: { scores: [] } }))
})

test('nome, guia em quatro passos, ranking, áudio e sorteio da ponte uma vez por carga', async ({ page }) => {
  const body = []
  await page.route('**/api/telegram/session', route => {
    if (route.request().method() === 'POST') body.push(route.request().postDataJSON())
    return route.fulfill({ json: { name } })
  })
  await open(page)
  const bridge = page.locator('#background')
  const first = await bridge.getAttribute('data-bridge')
  expect(first).toBeTruthy()
  await expect(page).toHaveURL(/\/games\/frisbee\/$/)
  await expect(page.locator('input')).toHaveCount(0)
  await expect(page.locator('#name')).toHaveText(name)
  const audio = await page.evaluate(() => window.music.map(a => [a.getAttribute('src'), a.volume]))
  expect(audio.map(([src]) => src)).toEqual(['assets/audio/louie-louie.mp3', 'assets/audio/flying-disk.mp3'])
  for (const [, volume] of audio) expect(volume).toBeCloseTo(.1, 7)
  await page.click('[data-player=rotario]')
  await page.click('#guide')
  await expect(page.locator('#how li')).toHaveCount(4)
  await expect(page.locator('#rules tr')).toHaveText([
    'Com a mão acima da cabeça150', 'Correndo para a direita200', 'Correndo para a esquerda250',
    'Mergulhando para a direita300', 'Mergulhando para a esquerda350', 'Sem recepção0',
  ])
  await page.click('#how .back')
  await expect(page.locator('#game')).toBeHidden()
  await page.click('#ranking')
  await expect(page.locator('#board-message')).toContainText('Ainda não há')
  await page.click('#board .back')
  for (const size of sizes) {
    await page.setViewportSize(size)
    await expect(bridge).toHaveAttribute('data-bridge', first)
    await expect(page.locator('[data-player=rotario]')).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator('#name')).toHaveText(name)
  }
  await page.reload()
  await expect(page.locator('#start')).toBeEnabled()
  await expect(bridge).not.toHaveAttribute('data-bridge', first)
  expect(body).toEqual([{ code }])
})

test('pés alinhados, meia altura e centros das mãos sobre a arte nas duas orientações', async ({ page }) => {
  await open(page)
  const { feet, misses } = await page.evaluate(async () => {
    const { pose, BOBETO_HEIGHT } = await import('./js/poses.js')
    const { drawPlayer } = await import('./js/renderer.js')
    const { loadArt } = await import('./js/scenery.js')
    const art = await loadArt()
    const canvas = document.createElement('canvas')
    canvas.width = 672
    canvas.height = 576
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    ctx.imageSmoothingEnabled = false
    const feet = [], misses = []
    for (const id of ['bobeto', 'rotario']) {
      const scale = 412 / BOBETO_HEIGHT
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      drawPlayer(ctx, art, { scale, x: x => 336 + x * scale, y: y => 538 - y * scale }, pose(id, 0, 1))
      const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height)
      let first = canvas.height, last = -1
      for (let i = 3; i < data.length; i += 4) {
        if (!data[i]) continue
        last = Math.floor(i / 4 / canvas.width)
        first = Math.min(first, last)
      }
      feet.push({ bottom: last, height: last - first + 1 })

      for (const action of ['release', 'high', 'run', 'dive', 'land']) {
        for (const direction of [-1, 1]) {
          for (let frame = 0; frame < (action === 'run' ? 8 : 1); frame++) {
            const player = pose(id, 0, direction, action, frame)
            const x = n => (n - player.left) / player.scale
            const y = n => (player.top - n) / player.scale
            ctx.clearRect(0, 0, canvas.width, canvas.height)
            drawPlayer(ctx, art, { scale: 1 / player.scale, x, y }, player)
            for (const hand of player.hands) {
              const { data } = ctx.getImageData(Math.round(x(hand.x)), Math.round(y(hand.y)), 1, 1)
              if (!data[3]) misses.push({ id, direction, action, frame })
            }
          }
        }
      }
    }
    return { feet, misses }
  })
  expect(feet).toEqual([{ bottom: 537, height: 412 }, { bottom: 537, height: 206 }])
  expect(misses).toEqual([])
})

test('cada par de pontes encaixa no percurso e termina em duas margens na abertura', async ({ page }) => {
  await open(page)
  const errors = await page.evaluate(async () => {
    const { bridges, drawCourse, drawHome, loadArt } = await import('./js/scenery.js')
    const art = await loadArt()
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    const errors = []
    const bank = i => bridges[i] + '--' + bridges[(i + 1) % bridges.length]
    function hasPartialAlpha(data) {
      for (let j = 3; j < data.length; j += 4) {
        if (data[j] !== 0 && data[j] !== 255) return true
      }
      return false
    }

    for (const i of bridges.keys()) {
      const image = art[bank(i)]
      const w = canvas.width = image.width
      const h = canvas.height = image.height
      ctx.drawImage(image, 0, 0)
      const { data } = ctx.getImageData(0, 0, w, h)
      // Both versions of a bank must meet the same pixels on each bridge.
      const pixels = new Uint32Array(data.buffer)
      const column = (x, y) => Array.from({ length: h / 2 }, (_, j) => pixels[(y + j) * w + x])
      for (const x of [0, w - 1]) {
        const joined = column(x, 0), end = column(x, h / 2)
        if (!joined.some(Boolean) || joined.some((p, j) => p !== end[j])) errors.push(bank(i) + ' borda ' + x)
      }
      if (h % 2 || column(Math.floor(w / 2), h / 2).some(Boolean)) errors.push(bank(i) + ' pontas')
      if (hasPartialAlpha(data)) errors.push(bank(i) + ' alfa')
    }

    // Mark the waterline on copies of the real sprites. The red channel on the
    // last row identifies which bridge, connection or headland was rendered.
    function mark(image, ...codes) {
      const copy = document.createElement('canvas')
      copy.width = image.width
      copy.height = image.height
      const pen = copy.getContext('2d')
      pen.drawImage(image, 0, 0)
      for (const [j, code] of codes.entries()) {
        pen.fillStyle = `rgb(${code},0,0)`
        pen.fillRect(0, (j + 1) * copy.height / codes.length - 8, copy.width, 8)
      }
      return copy
    }
    const span = i => i + 1
    const link = i => span(i) + bridges.length
    const tip = i => link(i) + bridges.length
    for (const [i, id] of bridges.entries()) {
      art[id] = mark(art[id], span(i))
      art[bank(i)] = mark(art[bank(i)], link(i), tip(i))
    }
    for (const id of ['ceu', 'serras', 'metropole', 'arvores', 'agua', 'pista']) {
      art[id] = document.createElement('canvas')
    }
    canvas.width = 1365
    canvas.height = 507
    ctx.imageSmoothingEnabled = false
    function waterline(fraction) {
      const y = Math.round(canvas.height * fraction) - 1
      const { data } = ctx.getImageData(0, y, canvas.width, 1)
      const codes = []
      for (let x = 0; x < data.length; x += 4) {
        if (codes.at(-1) !== data[x]) codes.push(data[x])
      }
      return codes.join()
    }
    for (const [i, id] of bridges.entries()) {
      const trackScale = canvas.height / 385
      for (const dx of [0, .5, 1.25]) {
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        drawCourse(ctx, art, { trackScale, scroll: 1665 * trackScale - canvas.width / 2 + dx }, i)
        const next = (i + 1) % bridges.length
        if (waterline(.737) !== [span(i), link(i), span(next)].join()) errors.push(bank(i) + ' percurso')
        const { data } = ctx.getImageData(500, 140, 365, 225)
        if (hasPartialAlpha(data)) errors.push(bank(i) + ' suavização')
      }
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      drawHome(ctx, art, id, false)
      const prev = (i + bridges.length - 1) % bridges.length
      if (waterline(.825) !== [0, tip(prev), span(i), tip(i), 0].join()) errors.push(id + ' abertura')
    }
    return errors
  })
  expect(errors).toEqual([])
})

test('as barras, o mapa e o voo por várias pontes sobrevivem à rotação', async ({ page }) => {
  // Observe the actual draw commands, without a debug interface in the game.
  await page.addInitScript(() => {
    const draw = CanvasRenderingContext2D.prototype.drawImage
    const pattern = CanvasRenderingContext2D.prototype.createPattern
    window.planes = {}
    window.bridges = new Set()
    CanvasRenderingContext2D.prototype.createPattern = function (img, repeat) {
      if (this.canvas.id === 'field' && img.src?.includes('/pontes/')) window.bridges.add(img.src)
      return pattern.call(this, img, repeat)
    }
    CanvasRenderingContext2D.prototype.drawImage = function (img, ...args) {
      if (img.src?.endsWith('/aviao-telegram.png')) {
        const { e, f } = this.getTransform()
        window.planes[this.canvas.id] = { x: e / this.canvas.width, y: f / this.canvas.height }
      }
      return draw.call(this, img, ...args)
    }
  })
  await open(page)
  await page.click('[data-player=rotario]')
  await page.click('#start')
  await tick(page, 275)
  for (const size of sizes) {
    await page.setViewportSize(size)
    await layout(page)
    await phase(page, 'speed')
    await expect(page.locator('#speed-meter')).toHaveAttribute('aria-valuenow', '50')
  }
  await page.click('#speed')
  await expect(page.locator('#speed')).toHaveClass(/locked/)
  await tick(page, 275)
  await expect(page.locator('#angle-meter')).toHaveAttribute('aria-valuenow', '50')
  for (const size of sizes) {
    await page.setViewportSize(size)
    await layout(page)
  }
  await page.click('#angle')
  await tick(page, 400)
  await phase(page, 'flight')
  await expect(page.locator('#speech')).toHaveText('botou na chapa?')
  await expect(page.locator('#receiver')).toHaveText('Bobeto')
  await tick(page, 4800)
  for (const size of sizes) {
    await page.setViewportSize(size)
    await layout(page)
    await phase(page, 'flight')
    await expect(page.locator('#attempt')).toHaveText('1/3')
    const { field, map } = await page.evaluate(() => window.planes)
    expect(field.x).toBeCloseTo(.43, 2)
    expect(field.y).toBeGreaterThan(0)
    expect(field.y).toBeLessThan(1)
    expect(map.x).toBeGreaterThan(.25)
    expect(map.x).toBeLessThan(.4)
    expect(map.y).toBeGreaterThan(0)
    expect(map.y).toBeLessThan(.55)
  }
  await tick(page, 5600)
  expect(await page.evaluate(() => window.bridges.size)).toBeGreaterThanOrEqual(3)
  await phase(page, 'outcome')
  await expect(page.locator('#score')).toHaveText('0000')
  await expect(page.locator('#speech')).toBeHidden()
  await expect(page.locator('#speech')).toBeEmpty()
  await expect(page.locator('#catch-type')).toHaveText('Sem recepção')
})

test('pausa congela o voo e o mouse move Bobeto para pegar o emoji', async ({ page }) => {
  await open(page)
  await page.evaluate(seed => { Math.random = () => seed }, 1.5 / pairs.length)
  await page.click('[data-player=rotario]')
  await page.click('#start')
  await throwPlane(page)
  await expect(page.locator('#speech')).toHaveText('e a foto do almoço?')
  await tick(page, 6000)
  await page.click('#pause-game')
  await expect(page.locator('#paused')).toBeVisible()
  const map = () => page.locator('#map').evaluate(canvas => canvas.toDataURL())
  const frozen = await map()
  await page.clock.fastForward(10000)
  expect(await map()).toBe(frozen)
  await page.click('#resume')
  await phase(page, 'flight')
  for (const [action, ms] of [['left', 1250], ['high', 1600]]) {
    const button = page.locator('[data-action=' + action + ']')
    const box = await button.boundingBox()
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await expect(button).toHaveClass(/held/)
    await tick(page, ms)
    await page.mouse.up()
  }
  await phase(page, 'outcome')
  await expect(page.locator('#gain')).toHaveText('+150')
  const emoji = await page.locator('#speech').textContent()
  expect(emoji).toMatch(/^\p{Extended_Pictographic}$/u)
  await tick(page, 500)
  await expect(page.locator('#speech')).toHaveText(emoji)
})

test('três recepções pelo teclado, resposta do par, placar reproduzido e posição final', async ({ page }) => {
  const runs = []
  const player = { position: 1, name, best: 1050 }
  await page.route('**/api/telegram/scores', route => {
    if (route.request().method() === 'POST') runs.push(route.request().postDataJSON())
    return route.fulfill({ json: { scores: [player], player } })
  })
  await open(page)
  await page.click('#start')
  for (let i = 1; i <= 3; i++) {
    await expect(page.locator('#attempt')).toHaveText(i + '/3')
    await throwPlane(page)
    await expect(page.locator('#speech')).toHaveText('botou na chapa?')
    await tick(page, 5000)
    await page.keyboard.down('ArrowRight')
    await tick(page, 2583)
    await page.keyboard.up('ArrowRight')
    await tick(page, 2500)
    await page.keyboard.down('ArrowLeft')
    await page.keyboard.down('ArrowDown')
    await tick(page, 600)
    await page.keyboard.up('ArrowDown')
    await page.keyboard.up('ArrowLeft')
    await phase(page, 'outcome')
    await expect(page.locator('#speech')).toBeVisible()
    await expect(page.locator('#speech')).toHaveText('nada mein, so paguei o uber')
    await expect(page.locator('#catch-type')).toHaveText('Mergulhando para a esquerda')
    await expect(page.locator('#gain')).toHaveText('+350')
    await expect(page.locator('#score')).toHaveText(String(i * 350).padStart(4, '0'))
    await page.click('#next')
  }
  await expect(page.locator('#total')).toHaveText('1050 pontos')
  await expect(page.locator('#position')).toContainText('1º no ranking')
  expect(runs).toHaveLength(1)
  expect(Object.keys(runs[0]).sort()).toEqual(['attempts', 'launcher'])
  expect(replay(runs[0])).toBe(1050)
  await page.click('#result-board')
  await expect(page.locator('#rows .me')).toContainText(name)
  await page.click('#board .back')
  await page.click('#result .home-button')
  await expect(page.locator('#home')).toBeVisible()
})

test('dois dedos mantêm a corrida e o braço, inclusive ao soltar em ordem inversa', async ({ page, browserName, hasTouch }) => {
  test.skip(browserName !== 'chromium' || !hasTouch, 'Injeção de dois dedos via tela de toque Chromium')
  await open(page)
  await page.tap('#start')
  await throwPlane(page)
  await tick(page, 8525)
  const session = await page.context().newCDPSession(page)
  const finger = async (action, id) => {
    const box = await page.locator('[data-action=' + action + ']').boundingBox()
    return { id, x: box.x + box.width / 2, y: box.y + box.height / 2 }
  }
  const right = await finger('right', 1)
  const up = await finger('high', 2)
  const touch = (type, touchPoints) => session.send('Input.dispatchTouchEvent', { type, touchPoints })
  await touch('touchStart', [right])
  await touch('touchStart', [right, up])
  await expect(page.locator('#controls .held')).toHaveCount(2)
  await touch('touchEnd', [up])
  await expect(page.locator('[data-action=right]')).toHaveClass(/held/)
  await expect(page.locator('#controls .held')).toHaveCount(1)
  await touch('touchStart', [right, up])
  await tick(page, 1700)
  await touch('touchEnd', [])
  await expect(page.locator('#gain')).toHaveText('+150')
  await expect(page.locator('#controls .held')).toHaveCount(0)
})

test('sem armazenamento ou sessão, a web não inventa identidade nem envia pontos', async ({ page }) => {
  let submissions = 0
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('Storage disabled') } })
  })
  await page.route('**/api/telegram/session', route => route.fulfill({ status: 401, json: {} }))
  await page.route('**/api/telegram/scores', route => {
    submissions++
    return route.fulfill({ status: 401, json: {} })
  })
  await open(page)
  await expect(page.locator('#open-bot')).toHaveAttribute('href', 'https://t.me/fliperamagamesbot?game=tabelinha')
  await expect(page.locator('#name')).toBeHidden()
  await page.click('#start')
  for (let i = 0; i < 3; i++) {
    await throwPlane(page)
    await tick(page, 10800)
    await page.click('#next')
  }
  await expect(page.locator('#position')).toContainText('Jogue pelo Telegram')
  expect(submissions).toBe(0)
})
