import { test, expect } from '@playwright/test'
import { openGame } from '../../../tests/open-game.js'
import { DOWN, LEFT, UP } from '../public/js/dive.js'
import { gateway } from '../../vestiario/tests/fixture.js'
import { fixture, mount, origin } from './fixture.js'
import { elapse, pilot, prepare } from './play.js'
import { airCourse, boatCourse, defeat } from './course.js'

test.use({ trace: 'off' })

async function open(page, seed) {
  await prepare(page, seed)
  await page.goto(mount)
  await expect(page.locator('#name')).toHaveText('dev')
  await expect(page.locator('#start')).toBeEnabled()
}

test('a baía animada conserva título, subtítulo e controles ao girar a tela', async ({ page }) => {
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(mount)
  const scene = page.locator('#scene')
  await expect(page.locator('#start')).toBeEnabled()
  await expect(page.locator('#objective')).toContainText('seis mergulhadoras')
  await expect(page.locator('#logo')).toHaveAttribute('alt', 'Submaré')
  await expect(page.locator('#subtitle')).toHaveText('O Resgate das Asiáticas')
  await expect(scene).toHaveAttribute('aria-label', /Jota Pê.*baía/)
  await expect(page).toHaveTitle(/Submaré.*O Resgate das Asiáticas/)
  for (const [width, height] of [[320, 480], [390, 844], [768, 1024], [1024, 768], [568, 320], [844, 390]]) {
    await page.setViewportSize({ width, height })
    await expect.poll(() => scene.evaluate(c => Math.abs(c.width / c.height - c.clientWidth / c.clientHeight))).toBeLessThan(.01)
    let bottom = 0
    for (const selector of ['#subtitle', '#objective', '#start', '#home .options', '#privacy']) {
      const item = page.locator(selector)
      await expect(item).toBeInViewport({ ratio: .99 })
      const box = await item.boundingBox()
      expect(box.y).toBeGreaterThanOrEqual(bottom)
      bottom = box.y + box.height
    }
  }
  expect(errors).toEqual([])
})

test('a baía aparece durante a identificação e só uma sessão válida libera a partida', async ({ page }) => {
  let received
  const session = new Promise(resolve => { received = resolve })
  await page.route('**/api/telegram/session', route => received(route), { times: 1 })
  await page.goto(mount, { waitUntil: 'commit' })
  const pending = await session
  await expect(page.locator('#start')).toBeDisabled()
  await expect.poll(() => page.locator('#scene').evaluate(canvas => {
    const [r, g, b] = canvas.getContext('2d').getImageData(0, 0, 1, 1).data
    return r + g + b
  })).toBeGreaterThan(0)
  await pending.fulfill({ status: 503 })
  await expect(page.locator('#load-error')).toBeVisible()
  await expect(page.locator('#start')).toBeHidden()
  await expect(page.locator('#reload')).toBeInViewport()
  await page.click('#reload')
  await expect(page.locator('#name')).toHaveText('dev')
  await expect(page.locator('#start')).toBeEnabled()
})

test('o cenário completa o ciclo sem emenda e cobre as bordas nos dois sentidos', async ({ page }) => {
  await page.goto(mount)
  const checks = await page.evaluate(async () => {
    const { landscape } = await import('./js/bay.js')
    return [[390 / 844, 0, true], [16 / 9, 0], [390 / 512, 1], [2.4, 2]].map(([aspect, region, home]) => {
      const bay = landscape(aspect, region, home)
      const frame = bay.draw(0)
      const pixels = () => frame.getContext('2d').getImageData(0, 0, frame.width, frame.height).data
      const first = pixels()
      let covered = true
      for (const pan of [-1, 1]) {
        bay.draw(1, pan)
        const data = pixels()
        for (let i = 3; i < data.length; i += 4) {
          if (data[i] !== 255) covered = false
        }
      }
      bay.draw(2)
      const animated = pixels().some((v, i) => v !== first[i])
      bay.draw(4)
      const seamless = pixels().every((v, i) => v === first[i])
      return { covered, animated, seamless }
    })
  })
  for (const scene of checks) expect(scene).toEqual({ covered: true, animated: true, seamless: true })
})

test('movimento reduzido congela só a decoração e o menu volta a animar ao reativá-lo', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await open(page)
  const pixels = () => page.locator('canvas').evaluate(canvas => canvas.toDataURL())
  const still = await pixels()
  await elapse(page, 384)
  expect(await pixels() === still).toBe(true)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  // Media query changes are delivered asynchronously by the browser.
  await expect.poll(async () => {
    await elapse(page, 160)
    return await pixels() !== still
  }).toBe(true)
  await page.click('#start')
  await elapse(page, 512)
  await expect(page.locator('#air')).toHaveText('25%')
  await expect(page.locator('.oxygen')).not.toHaveClass(/low/)
})

test('o painel não desloca os botões com números longos, lotação e ar crítico', async ({ page }) => {
  // Exercise the real panel without injecting artificial values into a run.
  const display = values => page.evaluate(async values => {
    const { refresh } = await import('./js/hud.js')
    const { mission } = await import('./js/dive.js')
    refresh(Object.assign(mission(1), { phase: 'active', air: 64 }, values))
  }, values)
  await open(page)
  await page.click('#start')
  for (const [width, height] of [[320, 480], [568, 320], [390, 650], [1366, 768]]) {
    await page.setViewportSize({ width, height })
    const bounds = () => page.locator('#hud > div').evaluateAll(nodes => nodes.map(node => {
      const { x, y, width, height } = node.getBoundingClientRect()
      return [x, y, width, height]
    }))
    await elapse(page, 64)
    await display({})
    const normal = await bounds()
    await display({ score: 987654321, level: 12344, rescued: 44444, reserves: 999, aboard: 6, air: 8 })
    await expect(page.locator('#score')).toHaveText('987654321')
    await expect(page.locator('#stage')).toHaveText('12345')
    expect(await bounds()).toEqual(normal)
    const overflow = await page.locator('#hud > div').evaluateAll(nodes => nodes
      .filter(el => el.scrollWidth > el.clientWidth + 1).map(el => el.className))
    expect(overflow, String(width)).toEqual([])
  }
})

test('abre pelo cartão simulado, limpa o código e pede nova sessão após a expiração', async ({ page }) => {
  const app = await fixture({ telegram: true })
  const cleanup = [app.close]
  try {
    const site = await gateway({ after: close => cleanup.unshift(close) }, () => app.host, { origin })
    const url = await app.launch()
    const entry = site.url + url.pathname
    await page.goto(entry)
    await expect(page.getByText('Abra este jogo pelo Telegram')).toBeVisible()
    await expect(page.getByRole('link', { name: 'Abrir no Telegram' })).toHaveAttribute('href',
      'https://t.me/fliperamagamesbot?game=submare')
    await expect(page.locator('canvas')).toHaveCount(0)
    await openGame(page, 'submare', () => page.goto(entry + url.hash))
    await expect(page.locator('#name')).toHaveText('Bia')
    await expect(page).toHaveURL(entry)
    await page.reload()
    await expect(page.locator('#start')).toBeEnabled()
    app.advance(43_200_000)
    await page.click('#home .ranking')
    await expect(page.locator('#board-status')).toContainText('Sessão expirada')
    await page.reload()
    await expect(page.getByText('Abra este jogo pelo Telegram')).toBeVisible()
  } finally {
    for (const close of cleanup) await close()
  }
})

test('instruções, som persistente, pausa por perda de foco e retorno à tela inicial', async ({ page }) => {
  await open(page)
  await page.click('#help-button')
  await expect(page.locator('#instructions')).toContainText('Subir de mãos vazias')
  await page.click('#instructions .back')
  await page.click('#home .sound')
  await page.reload()
  await expect(page.locator('#home .sound')).toHaveAttribute('aria-label', 'Ligar som')
  await page.click('#start')
  await elapse(page, 512)
  await expect(page.locator('#air')).toHaveText('25%')
  await page.keyboard.down('s')
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  await expect(page.locator('#paused')).toBeVisible()
  await elapse(page, 3000)
  await expect(page.locator('#air')).toHaveText('25%')
  await page.click('#resume')
  await elapse(page, 3000)
  await expect(page.locator('#air')).toHaveText('100%')
  await page.keyboard.up('s')
  await page.keyboard.press('p')
  await expect(page.locator('#paused')).toBeVisible()
  await page.keyboard.press('p')
  await expect(page.locator('#paused')).toBeHidden()
  await page.keyboard.press('Escape')
  await expect(page.locator('#paused')).toBeVisible()
  await page.click('#paused .home-button')
  await expect(page.locator('#home')).toBeVisible()
  await expect(page.locator('#game')).toBeHidden()
})

test('o Jota Pê fica nivelado ao descer e subir e mantém a altura ao parar', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await open(page)
  await page.click('#start')
  const canvas = page.locator('canvas')
  await canvas.evaluate(canvas => {
    const g = canvas.getContext('2d')
    const draw = g.drawImage.bind(g)
    g.drawImage = (image, ...args) => {
      // The player's propeller frames are 168 × 96.
      if (image.width === 168 && image.height === 96) {
        const { a, b, c, f } = g.getTransform()
        canvas.hull = { direction: Math.sign(a), level: b === 0 && c === 0, y: f }
      }
      draw(image, ...args)
    }
  })
  const fly = pilot(page, [[132, DOWN], [152, LEFT | UP], [162, 0]])
  async function hullAt(tick) {
    await fly(tick * 16)
    return canvas.evaluate(canvas => canvas.hull)
  }
  const surface = await hullAt(131)
  const down = await hullAt(151)
  const up = await hullAt(161)
  const stopped = await hullAt(166)
  expect(down.y).toBeGreaterThan(up.y)
  expect(up.y).toBeGreaterThan(surface.y)
  expect(down).toMatchObject({ direction: 1, level: true })
  expect(up).toMatchObject({ direction: -1, level: true })
  expect(stopped.level).toBe(true)
  expect(await hullAt(186)).toEqual(stopped)
})

test('a dica só indica setas quando há mergulhadoras no mar', async ({ page }) => {
  await open(page, 26)
  await page.click('#start')
  await page.keyboard.down('ArrowDown')
  await elapse(page, 148 * 16)
  await page.keyboard.up('ArrowDown')
  await expect(page.locator('#hint')).toHaveText('Abra caminho a tiros')
})

test('a partida pilotada resgata seis, recebe o bônus e entra no nível seguinte', async ({ page }) => {
  await open(page)
  // The 60 fps recording shows its last title frame at 3,983 ms.
  const titleMs = 3983
  expect(await page.evaluate(() => performance.now())).toBe(0)
  await page.clock.fastForward(titleMs)
  await page.click('#start')
  const fly = pilot(page)
  // Input changes a few milliseconds after a paint. Assign the preceding
  // simulation step to the old keys, even when no new frame has fired yet.
  await fly(129 * 16 - 4)
  await fly(153 * 16 - 4)
  await fly(177 * 16 - 4)
  await fly(184 * 16)
  await expect(page.locator('#hint')).toHaveText('Siga as setas verdes')
  await expect(page.locator('#crew')).toHaveText('1/6')
  await expect(page.locator('#score')).toHaveText('000020')
  // At tick 369 the pilot changes direction 4 ms into a 17 ms frame.
  // Check that the paint includes the remaining 13 ms.
  await fly(5900)
  await page.evaluate(() => { requestAnimationFrame(ms => { window.paintedAt = ms }) })
  await fly(5917)
  expect(await page.evaluate(() => window.paintedAt)).toBe(titleMs + 5917)
  await fly(535 * 16)
  await expect(page.locator('.aboard')).toHaveClass(/full/)
  await expect(page.locator('#crew')).toHaveText('6/6')
  await expect(page.locator('#score')).toHaveText('000160')
  await fly(710 * 16)
  await expect(page.locator('.aboard')).not.toHaveClass(/full/)
  await expect(page.locator('.saved')).toContainText('Salvas')
  await expect(page.locator('#rescued')).toHaveText('4')
  await expect(page.locator('#air')).toHaveText('0%')
  await fly(875 * 16)
  await expect(page.locator('#stage')).toHaveText('2')
  await expect(page.locator('#region')).toHaveText('Arcos de Coral')
  await expect(page.locator('#score')).toHaveText('001520')
  await expect(page.locator('#rescued')).toHaveText('6')
  await expect(page.locator('#air')).toHaveText('100%')
  await expect(page.locator('#lives')).toHaveText('4')
})

test('no nível 3 o barco atinge quem fica na superfície mesmo com movimento reduzido', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await open(page, boatCourse.seed)
  await page.click('#start')
  const fly = pilot(page, boatCourse.inputs)
  await fly(1100 * 16)
  await expect(page.locator('#stage')).toHaveText('3')
  await expect(page.locator('#lives')).toHaveText('4')
  await fly(1200 * 16)
  await expect(page.locator('#hint')).toHaveText('Submarino atingido')
  await fly(1380 * 16)
  await expect(page.locator('#lives')).toHaveText('3')
  await expect(page.locator('#air')).toHaveText('100%')
  await expect(page.locator('#stage')).toHaveText('3')
})

test('o alerta muda de forma no último quarto do tanque e termina na recarga', async ({ page }) => {
  await open(page, airCourse.seed)
  await page.click('#start')
  const fly = pilot(page, airCourse.inputs)
  const tank = page.locator('.oxygen')
  await fly(1655 * 16)
  await expect(tank).not.toHaveClass(/low/)
  await fly(1665 * 16)
  await expect(page.locator('#air')).toHaveText('25%')
  await expect(tank).toHaveClass(/low/)
  await expect(page.locator('#hint')).toHaveText('Pouco oxigênio!')
  expect(await page.locator('.tank').evaluate(el => getComputedStyle(el).backgroundImage)).toContain('gradient')
  await fly(2180 * 16)
  await expect(page.locator('#hint')).toHaveText('Faltou oxigênio')
  await fly(2280 * 16)
  await expect(page.locator('#lives')).toHaveText('3')
  await expect(tank).not.toHaveClass(/low/)
})

test('até o fim, reenvio após perda de resposta, recorde único e nova partida', async ({ page }) => {
  test.setTimeout(90000)
  const app = await fixture({ dev: true })
  try {
    const saved = []
    let failGet = true
    await page.route('**/api/telegram/scores', async route => {
      if (route.request().method() === 'GET') {
        if (!failGet) return route.continue()
        failGet = false
        return route.abort()
      }
      saved.push(route.request().postDataJSON())
      const response = await route.fetch()
      if (saved.length === 1) return route.abort()
      await route.fulfill({ response })
    })
    await prepare(page, defeat.seed)
    await page.goto(app.url)
    await page.click('#start')
    await page.keyboard.down('ArrowDown')
    await page.keyboard.down('Space')
    await elapse(page, 27000)
    await expect(page.locator('#lives')).toHaveText('1')
    await expect(page.locator('.lives')).toHaveClass(/last/)
    await elapse(page, 3000)
    await expect(page.locator('#lives')).toHaveText('0')
    await page.keyboard.up('Space')
    await page.keyboard.up('ArrowDown')
    await expect(page.locator('#total')).toHaveText('220 pontos')
    for (const selector of ['.sound', '#again', '.ranking', '.home-button']) {
      await expect(page.locator('#result ' + selector)).toBeInViewport({ ratio: .99 })
    }
    await page.click('#result .sound')
    await expect(page.locator('#result .sound')).toHaveAttribute('aria-pressed', 'false')
    await expect(page.locator('#retry')).toBeVisible()
    await page.click('#retry')
    await expect(page.locator('#status')).toContainText('1º no ranking')
    expect(saved).toEqual([defeat, defeat])
    await page.click('#result .ranking')
    await expect(page.locator('#board-retry')).toBeVisible()
    await page.click('#board-retry')
    await expect(page.locator('#rows tr')).toHaveCount(1)
    await expect(page.locator('#rows [aria-current] td')).toHaveText(['1º', 'dev', '220'])
    await page.click('#board .back')
    await page.click('#again')
    await expect(page.locator('#hud .sound')).toHaveAttribute('aria-label', 'Ligar som')
    await expect(page.locator('#score')).toHaveText('000000')
    await expect(page.locator('#lives')).toHaveText('4')
    await expect(page.locator('#result')).toBeHidden()
  } finally {
    await app.close()
  }
})

test('arrastar, atirar e girar o celular preserva a partida e a área de controle', async ({ page, isMobile, browserName }) => {
  const portrait = { width: 320, height: 568 }, landscape = { width: 568, height: 320 }
  await page.setViewportSize(portrait)
  await open(page)
  const press = selector => isMobile ? page.tap(selector) : page.click(selector)
  await press('#start')
  await elapse(page, 129 * 16)
  const stick = await page.locator('#stick').boundingBox()
  await page.mouse.move(stick.x + stick.width / 2, stick.y + stick.height / 2)
  await page.mouse.down()
  await page.mouse.move(stick.x + stick.width / 2, stick.y + stick.height * .9)
  await expect(page.locator('#knob')).not.toHaveCSS('transform', 'none')
  await elapse(page, 18 * 16)
  await page.mouse.up()
  await expect(page.locator('#knob')).toHaveCSS('transform', 'none')
  // The press and release happen within one simulated frame.
  await press('#fire')
  await elapse(page, 20 * 16)
  await expect(page.locator('#score')).toHaveText('000020')
  for (const size of [landscape, portrait]) {
    await page.setViewportSize(size)
    await elapse(page, 32)
    await expect(page.locator('#air')).toHaveText('99%')
    await expect(page.locator('#score')).toHaveText('000020')
    await expect(page.locator('#game')).toBeVisible()
    await expect(page.locator('#paused')).toBeHidden()
    for (const selector of ['canvas', '#hud', '#hud .sound', '#pause', '#stick', '#fire']) {
      if (!isMobile && size === landscape && ['#stick', '#fire'].includes(selector)) continue
      await expect(page.locator(selector)).toBeInViewport({ ratio: .99 })
    }
    const bounds = await page.locator('canvas').boundingBox()
    expect(bounds.height).toBeGreaterThan(220)
    expect(bounds.width).toBeGreaterThanOrEqual(319)
    if (isMobile && size === landscape) {
      const left = await page.locator('#stick').boundingBox()
      const right = await page.locator('#fire').boundingBox()
      expect(left.x + left.width).toBeLessThanOrEqual(bounds.x)
      expect(right.x).toBeGreaterThanOrEqual(bounds.x + bounds.width)
    }
  }
  await press('#pause')
  await expect(page.locator('#resume')).toBeInViewport()
  if (isMobile && browserName === 'chromium') {
    await press('#resume')
    const finger = async (id, selector, row) => {
      const box = await page.locator(selector).boundingBox()
      return { id, x: box.x + box.width / 2, y: box.y + box.height * row }
    }
    const stick = await finger(1, '#stick', .85)
    const fire = await finger(2, '#fire', .5)
    const stray = await finger(3, 'canvas', .3)
    const cdp = await page.context().newCDPSession(page)
    const touch = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
    await touch('touchStart', [stick])
    await touch('touchStart', [stick, fire])
    await touch('touchStart', [stick, fire, stray])
    await expect(page.locator('#knob')).not.toHaveCSS('transform', 'none')
    await expect(page.locator('#fire')).toHaveClass(/pressed/)
    // CDP takes the fingers being released, not those still pressed.
    await touch('touchEnd', [stick])
    await expect(page.locator('#knob')).toHaveCSS('transform', 'none')
    await expect(page.locator('#fire')).toHaveClass(/pressed/)
    await touch('touchEnd', [stray])
    await expect(page.locator('#fire')).toHaveClass(/pressed/)
    await touch('touchEnd', [])
    await expect(page.locator('#fire')).not.toHaveClass(/pressed/)
    // A short in-app viewport with asymmetric hardware insets.
    await page.setViewportSize({ width: 844, height: 390 })
    await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { left: 47, right: 24, bottom: 21 } })
    await elapse(page, 64)
    const hud = await page.locator('#hud').boundingBox()
    const canvas = await page.locator('canvas').boundingBox()
    const left = await page.locator('#stick').boundingBox()
    const right = await page.locator('#fire').boundingBox()
    expect(hud.x).toBeGreaterThanOrEqual(47)
    expect(hud.x + hud.width).toBeLessThanOrEqual(844 - 24)
    expect(left.x).toBeGreaterThanOrEqual(47)
    expect(left.x + left.width).toBeLessThanOrEqual(canvas.x)
    expect(right.x).toBeGreaterThanOrEqual(canvas.x + canvas.width)
    expect(right.x + right.width).toBeLessThanOrEqual(844 - 24)
    expect(canvas.y + canvas.height).toBeLessThanOrEqual(390 - 21)
    await cdp.detach()
  }
})
