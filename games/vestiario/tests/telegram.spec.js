import { test, expect } from '@playwright/test'

// Vestiário has its own server, apart from the shared one.
test.use({ baseURL: process.env.BASE_URL || 'http://127.0.0.1:4175' })

const mount = '/games/vestiario'
const name = 'João D’Ávila'
const code = 'x'.repeat(43)
const entry = mount + '/telegram#code=' + code
const state = (page, screen) => expect(page.locator('#stage')).toHaveAttribute('data-screen', screen)

async function tick(page, ms) {
  for (; ms > 0; ms -= 100) await page.clock.fastForward(Math.min(100, ms))
}

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const time = new Date('2026-03-01T10:00:00Z')
  await page.clock.install({ time })
  await page.clock.pauseAt(new Date(time.getTime() + 1000))
  // Never publish simulated matches or exchange real credentials, even with BASE_URL.
  await page.route('**/api/telegram/session', route => route.fulfill({ json: { name } }))
  await page.route('**/api/telegram/scores', route => route.fulfill({ status: 401, json: {} }))
})

test('Telegram limpa o código, usa o nome da conta e não abre a partida pelo endereço web', async ({ page }) => {
  const exchanged = []
  await page.route('**/api/telegram/session', route => {
    if (route.request().method() === 'POST') exchanged.push(route.request().postDataJSON())
    return route.fulfill({ json: { name } })
  })
  await page.goto(entry)
  await state(page, 'menu')
  await expect(page).toHaveURL(/\/games\/vestiario\/telegram$/)
  await page.reload()
  await state(page, 'menu')
  expect(exchanged).toEqual([{ code }])
  await page.locator('#menu [data-go=setup]').click()
  await expect(page.locator('#telegram-name')).toHaveText(name)
  await expect(page.locator('#telegram-player')).toContainText('ranking público')
  await page.locator('#setup-form [type=submit]').click()
  await expect(page.locator('#n0')).toHaveText(name)
  // An open session does not turn the web address into another way in.
  await page.goto(mount + '/')
  await expect(page.locator('#loading-text')).toContainText('só abre pelo Telegram')
  await state(page, 'loading')
})

test('um código inválido ou sessão ausente orienta a reabrir pelo Telegram', async ({ page }) => {
  await page.route('**/api/telegram/session', route => route.fulfill({ status: 401, json: {} }))
  for (const path of [entry, mount + '/telegram']) {
    await page.goto(path)
    await expect(page.locator('#loading-text')).toContainText('Volte ao Telegram e toque em Jogar')
    await expect(page.locator('#open-bot')).toBeVisible()
    await state(page, 'loading')
  }
})

test('sem armazenamento, a partida gira, respeita a área visível e envia sem o nome', async ({ page }) => {
  test.setTimeout(90_000)
  const sent = []
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() { throw new DOMException('Storage disabled', 'SecurityError') },
    })
  })
  await page.route('**/api/telegram/scores', route => {
    sent.push(route.request().postDataJSON())
    if (sent.length === 1) return route.fulfill({ status: 401, json: {} })
    return route.fulfill({ json: { player: { best: 1, position: 3, record: false }, scores: [] } })
  })
  await page.setViewportSize({ width: 390, height: 640 })
  await page.goto(entry)
  await state(page, 'menu')
  await page.evaluate(() => {
    document.documentElement.style.setProperty('--safe-top', '54px')
    Object.defineProperty(visualViewport, 'height', { value: 600, configurable: true })
    visualViewport.dispatchEvent(new Event('resize'))
  })
  const frame = await page.locator('#frame').boundingBox()
  expect([frame.y, frame.height]).toEqual([54, 546])
  await page.evaluate(() => {
    delete visualViewport.height
    visualViewport.dispatchEvent(new Event('resize'))
  })
  await page.locator('#menu [data-go=setup]').click()
  await page.locator('#setup-form [type=submit]').click()
  await tick(page, 4000)
  await page.setViewportSize({ width: 640, height: 390 })
  // Turning the phone pauses the match and keeps it.
  await state(page, 'pause')
  await expect(page.locator('#stage')).toHaveAttribute('data-layout', 'landscape')
  await page.locator('#resume').click()
  for (let i = 0; i < 160 && await page.locator('#stage').getAttribute('data-screen') !== 'result'; i++) await tick(page, 1000)
  await state(page, 'result')
  await expect(page.locator('#res-rank')).toContainText('Volte ao Telegram')
  await page.locator('#retry').click()
  await expect(page.locator('#res-rank')).toHaveText('Seu recorde: 1 gol. Posição no ranking: 3.')
  expect(sent[0]).toEqual({
    run: expect.stringMatching(/^[a-f0-9]{32}$/), goals: expect.any(Number), conceded: expect.any(Number), difficulty: 'medio',
  })
  expect(sent[1]).toEqual(sent[0])
})
