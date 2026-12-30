import { test, expect } from '@playwright/test'

const name = 'João D’Ávila'
const code = 'x'.repeat(43)
const mount = '/games/hugatto'
const entry = mount + '/telegram#code=' + code
const state = (page, screen) => expect(page.locator('#app')).toHaveAttribute('data-screen', screen)

async function tick(page, ms) {
  for (; ms > 0; ms -= 160) await page.clock.fastForward(Math.min(160, ms))
}

async function inside(page, selectors) {
  await expect.poll(() => page.evaluate(items => {
    const app = document.querySelector('#app').getBoundingClientRect()
    return items.filter(q => {
      const { width, height, left, top, right, bottom } = document.querySelector(q).getBoundingClientRect()
      return !width || !height || left < app.left - 1 || top < app.top - 1 ||
        right > app.right + 1 || bottom > app.bottom + 1
    })
  }, selectors)).toEqual([])
}

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const time = new Date('2026-03-01T10:00:00Z')
  await page.clock.install({ time })
  await page.clock.pauseAt(new Date(time.getTime() + 1000))
  // Never publish simulated runs or exchange real credentials, even with BASE_URL.
  await page.route('**/api/telegram/session', route => route.fulfill({ json: { name } }))
  await page.route('**/api/telegram/scores', route => route.fulfill({ json: { id: 1, scores: [] } }))
  await page.route('**/api/scores', route => route.fulfill({ json: { scores: [] } }))
})

test('Telegram limpa o código, mostra o nome público e ignora o apelido web', async ({ page }) => {
  const exchanged = []
  await page.route('**/api/telegram/session', route => {
    if (route.request().method() === 'POST') exchanged.push(route.request().postDataJSON())
    return route.fulfill({ json: { name } })
  })
  await page.goto(mount + '/')
  await page.evaluate(() => localStorage.setItem('hugatto.nome', 'Apelido web'))
  await page.goto(entry)
  await state(page, 'menu')
  await expect(page).toHaveURL(/\/telegram$/)
  await expect(page.locator('#player')).toBeHidden()
  await expect(page.locator('#telegram-name')).toHaveText(name)
  await expect(page.locator('#telegram-player')).toContainText('ranking público')
  expect((await page.requests()).every(r => !r.url().includes(code))).toBe(true)
  await page.reload()
  await state(page, 'menu')
  expect(exchanged).toEqual([{ code }])
  await page.keyboard.press('Space')
  await state(page, 'playing')
  await page.keyboard.press('p')
  await page.locator('#home').click()
  await expect(page.locator('#telegram-name')).toHaveText(name)
  await page.goto(mount + '/')
  await expect(page.locator('#player')).toHaveCount(0)
  await expect(page.locator('#telegram-name')).toHaveText(name)
})

test('um código inválido ou sessão ausente orienta a reabrir sem entrar como Visitante', async ({ page }) => {
  let gets = 0
  await page.route('**/api/telegram/session', route => {
    if (route.request().method() === 'GET') gets++
    return route.fulfill({ status: 401, json: {} })
  })
  for (const path of [entry, mount + '/telegram']) {
    await page.goto(path)
    await expect(page.locator('#loading')).toContainText('Volte ao Telegram e toque em Jogar')
    await expect(page).toHaveURL(/\/telegram$/)
    await page.keyboard.press('Space')
    await expect(page.locator('#play')).toBeHidden()
    await expect(page.locator('#player')).toBeHidden()
  }
  expect(gets).toBe(1)
})

test('voo pelo Telegram gira sem perder ponto, pausa e reenvia o mesmo run sem nome', async ({ page, hasTouch }) => {
  const runs = []
  const publicPosts = []
  const scores = Array.from({ length: 10 }, (_, i) => ({ id: i + 1, name: 'Piloto ' + i, score: 10 - i, skin: 'mit' }))
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() { throw new DOMException('Storage disabled', 'SecurityError') },
    })
    Object.defineProperty(document, 'fullscreenEnabled', { value: false })
  })
  await page.route('**/api/scores', route => {
    if (route.request().method() === 'POST') publicPosts.push(route.request().postDataJSON())
    return route.fulfill({ json: { scores } })
  })
  await page.route('**/api/telegram/scores', route => {
    const run = route.request().postDataJSON()
    runs.push(run)
    if (runs.length === 1) return route.fulfill({ status: 401, json: {} })
    scores[9] = { id: 11, name, score: run.score, skin: run.skin }
    return route.fulfill({ json: { id: 11, scores } })
  })
  await page.setViewportSize({ width: 390, height: 560 })
  await page.goto(entry)
  await state(page, 'menu')
  await page.evaluate(() => {
    const root = document.documentElement.style
    root.setProperty('--safe-top', '54px')
    root.setProperty('--safe-bottom', '20px')
    Math.random = () => .5
  })
  await tick(page, 100)
  await expect(page.locator('#fullscreen')).toBeHidden()
  await inside(page, ['#logo', '#hero', '#telegram-player', '#play', '#sound', '#open-ranking'])
  await page.locator('#wardrobe').click()
  await inside(page, ['#gallery .panel', '#close', '#random'])
  await page.getByRole('button', { name: '99 Táxi', exact: true }).click()
  if (hasTouch) await page.locator('#play').tap()
  else await page.locator('#play').click()
  for (let i = 0; i < 6; i++) {
    await tick(page, 635)
    if (hasTouch) await page.touchscreen.tap(240, 200)
    else await page.mouse.click(240, 200)
    if (i === 3) {
      await expect(page.locator('#score')).toHaveText('1')
      await page.setViewportSize({ width: 568, height: 320 })
      await tick(page, 20)
      await state(page, 'playing')
      await expect(page.locator('#score')).toHaveText('1')
      await inside(page, ['#score', '#level-badge', '#sound', '#pause'])
      await expect.poll(() => page.locator('#game').evaluate(canvas => {
        const box = canvas.getBoundingClientRect()
        return [box.top, box.height, Math.round(canvas.width / canvas.height * 100)]
      })).toEqual([54, 246, 231])
    }
  }
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value: true, configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
    delete document.hidden
  })
  await state(page, 'paused')
  await inside(page, ['#overlay .panel', '#home', '#again'])
  await page.locator('#again').click()
  await tick(page, 1800)
  await state(page, 'over')
  await expect(page.locator('#save-status')).toContainText('Volte ao Telegram')
  await inside(page, ['#overlay .panel', '#home', '#again', '#retry', '#over-ranking'])
  await expect(page.locator('#points')).toHaveText('2')
  await expect(page.locator('#result-outfit')).toHaveText('Hugo 99 Táxi')
  expect(runs).toEqual([{ score: 2, run: expect.stringMatching(/^[a-f0-9]{32}$/), skin: 'taxi' }])
  await page.locator('#retry').click()
  await expect(page.locator('#save-status')).toContainText('Salvo!')
  expect(runs).toEqual([runs[0], runs[0]])
  await page.locator('#over-ranking').click()
  await expect(page.locator('#standings [aria-current] bdi')).toHaveText(name)
  await expect(page.locator('#standings [aria-current] img')).toHaveAttribute('alt', 'Hugo 99 Táxi')
  await inside(page, ['#ranking .panel', '#close-ranking', '#refresh', '#standings li:last-child'])
  await page.locator('#close-ranking').click()
  await page.locator('#again').click()
  await tick(page, 1800)
  await expect(page.locator('#save-status')).toContainText('Salvo!')
  expect(runs[2].run).not.toEqual(runs[0].run)
  expect(publicPosts).toEqual([])
})
