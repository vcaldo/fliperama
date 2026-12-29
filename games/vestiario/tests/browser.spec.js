import { test, expect } from '@playwright/test'

// Vestiário has its own server, apart from the shared one.
test.use({ baseURL: process.env.BASE_URL || 'http://127.0.0.1:4175' })

const mount = '/games/vestiario/'
const entry = mount + 'telegram#code=' + 'x'.repeat(43)
const state = (page, screen) => expect(page.locator('#stage')).toHaveAttribute('data-screen', screen)
const row = (name, best) => ({ name, best, wins: { facil: 1, medio: 0, dificil: 2 } })

// Short frames, as in production: the game caps each one at 100 ms.
async function tick(page, ms) {
  for (; ms > 0; ms -= 100) await page.clock.fastForward(Math.min(100, ms))
}

async function finish(page, seconds = 65) {
  for (let i = 0; i < seconds * 10; i++) {
    await page.clock.fastForward(100)
    if (i % 10 === 0 && await page.locator('#stage').getAttribute('data-screen') === 'result') return
  }
  await state(page, 'result')
}

test.beforeEach(async ({ page }) => {
  // Never publish simulated matches or exchange real credentials, even with BASE_URL.
  await page.route('**/api/telegram/session', route => route.fulfill({ json: { name: 'Ana' } }))
  await page.route('**/api/telegram/scores', route => route.fulfill({ json: route.request().method() === 'POST'
    ? { player: { best: 2, position: 1, record: true }, scores: [row('Ana', 2)] } : { scores: [] } }))
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const time = new Date('2026-03-01T10:00:00Z')
  await page.clock.install({ time })
  await page.clock.pauseAt(new Date(time.getTime() + 1000))
  await page.goto(entry)
  await state(page, 'menu')
})

test('fora do Telegram, a página só mostra o link do jogo', async ({ page }) => {
  const calls = []
  page.on('request', request => request.url().includes('/api/') && calls.push(request.url()))
  for (const path of ['/', mount, mount + '#code=' + 'x'.repeat(43)]) {
    await page.goto(path)
    await expect(page.locator('#loading-text')).toContainText('só abre pelo Telegram')
    await expect(page.locator('#open-bot')).toBeVisible()
    await expect(page.locator('#open-bot')).toHaveAttribute('href', 'https://t.me/fliperamagamesbot?game=vestiario')
    await state(page, 'loading')
  }
  expect(calls).toEqual([])
})

test('o jogo começa com o volume em 10%, mesmo para quem tinha os padrões antigos', async ({ page }) => {
  await page.evaluate(() => localStorage.setItem('vestiario.prefs', JSON.stringify({ music: .35, effects: .9, duration: '120' })))
  await page.reload()
  await state(page, 'menu')
  await expect(page.locator('#menu .tip')).toHaveText('Obs.: Se estiver no desktop, maximize o jogo e jogue com o teclado.')
  await expect(page.locator('#vol-music')).toHaveValue('0.1')
  await expect(page.locator('#vol-effects')).toHaveValue('0.1')
  await page.locator('#menu [data-go=setup]').click()
  await expect(page.locator('#durations label')).toHaveText(['30 s', '45 s', '60 s'])
  await expect(page.locator('[name=duration][value="60"]')).toBeChecked()
  await page.locator('[name=duration][value="30"]').check()
  await page.locator('#setup-form [type=submit]').click()
  await expect(page.locator('#clock')).toHaveText('30')
})

test('personagem e som ficam salvos', async ({ page }) => {
  await page.locator('#menu [data-go=setup]').click()
  await page.locator('[name=character][value=sanches]').check()
  await page.locator('#setup-form [type=submit]').click()
  await state(page, 'play')
  await expect(page.locator('#n0')).toHaveText('Ana')
  await expect(page.locator('#c0')).toHaveText('Mini Lucas Alberto')
  await page.locator('#sound-btn').click()
  await page.reload()
  await state(page, 'menu')
  await expect(page.locator('#menu [data-sound]')).toHaveText('Som: desligado')
  await page.locator('#menu [data-go=setup]').click()
  await expect(page.locator('[name=character][value=sanches]')).toBeChecked()
})

test('pausa congela o relógio, inclusive ao sair da janela', async ({ page }) => {
  await page.locator('#menu [data-go=setup]').click()
  await page.locator('#setup-form [type=submit]').click()
  await tick(page, 5000)
  await page.keyboard.press('p')
  await state(page, 'pause')
  const clock = await page.locator('#clock').textContent()
  expect(Number(clock)).toBeLessThan(60)
  await tick(page, 3000)
  await expect(page.locator('#clock')).toHaveText(clock)
  await page.locator('#resume').click()
  await state(page, 'play')
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  await state(page, 'pause')
  await page.locator('#quit').click()
  await state(page, 'menu')
})

test('a partida termina, repete o envio que falhou e mostra a posição', async ({ page }) => {
  test.setTimeout(90_000)
  const sent = []
  await page.route('**/api/telegram/scores', route => {
    if (route.request().method() !== 'POST') return route.fulfill({ json: { player: { best: 2, position: 1 }, scores: [row('Ana', 2), row('Ana', 1)] } })
    sent.push(route.request().postDataJSON())
    if (sent.length === 1) return route.abort('failed')
    return route.fulfill({ json: { player: { best: 2, position: 1, record: true }, scores: [] } })
  })
  await page.locator('#menu [data-go=setup]').click()
  await page.locator('[name=difficulty][value=dificil]').check()
  await page.locator('#setup-form [type=submit]').click()
  await finish(page, 160)
  await expect(page.locator('#res-rank')).toContainText('Sem conexão')
  const [goals, conceded] = (await page.locator('#res-score').textContent()).split(' x ').map(Number)
  expect(sent).toEqual([{ run: expect.stringMatching(/^[a-f0-9]{32}$/), goals, conceded, difficulty: 'dificil' }])
  await page.locator('#retry').click()
  await expect(page.locator('#res-rank')).toHaveText('Novo recorde: 2 gols. Posição no ranking: 1.')
  await expect(page.locator('#retry')).toBeHidden()
  expect(sent).toEqual([sent[0], sent[0]])
  await page.locator('#see-rank').click()
  await expect(page.locator('#rank-body tr')).toHaveCount(2)
  await expect(page.locator('#rank-body tr.me td')).toHaveText(['1', 'Ana', '2', '1', '0', '2'])
  await page.locator('#ranking [data-go=menu]').click()
  await state(page, 'result')
  await page.locator('#again').click()
  await state(page, 'play')
  await expect(page.locator('#s0')).toHaveText('0')
})

test('ranking vazio, sem conexão e atualizado', async ({ page }) => {
  await page.locator('#menu [data-go=ranking]').click()
  await expect(page.locator('#rank-status')).toContainText('Ninguém balançou a rede')
  await page.route('**/api/telegram/scores', route => route.abort('failed'))
  await page.locator('#refresh').click()
  await expect(page.locator('#rank-status')).toContainText('Verifique a conexão')
  await page.route('**/api/telegram/scores', route => route.fulfill({ json: { scores: [row('Ana', 2)] } }))
  await page.locator('#refresh').click()
  await expect(page.locator('#rank-body td')).toHaveText(['1', 'Ana', '2', '1', '0', '2'])
})

test('todas as telas cabem na área visível, em pé e deitado', async ({ page }) => {
  for (const [width, height] of [[320, 480], [390, 560], [430, 932], [568, 320], [844, 390], [1280, 720]]) {
    await page.setViewportSize({ width, height })
    await tick(page, 100)
    for (const screen of ['menu', 'setup', 'help', 'ranking']) {
      if (screen !== 'menu') await page.locator(`#menu [data-go=${screen}]`).click()
      await expect.poll(() => page.evaluate(id => [...document.querySelectorAll(`#${id} .sheet, #${id} h1, #${id} nav .btn, #${id} .tip`)]
        .filter(node => node.offsetWidth && !node.closest('[hidden]')).filter(node => {
          const { left, top, right, bottom } = node.getBoundingClientRect()
          return left < -1 || top < -1 || right > innerWidth + 1 || bottom > innerHeight + 1
        }).map(node => node.textContent), screen), `${screen} em ${width}×${height}`).toEqual([])
      if (screen !== 'menu') await page.locator(`#${screen} [data-go=menu]`).click()
    }
  }
})
