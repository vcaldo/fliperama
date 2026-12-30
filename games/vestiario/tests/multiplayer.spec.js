import { test as base, expect } from '@playwright/test'
import { config, fixture, gateway, mount } from './fixture.js'

// Two real pages against a real server with a fake Bot API, in real time.
const test = base.extend({
  club: async ({ browser, contextOptions }, use) => {
    const cleanup = []
    const t = { after: task => cleanup.unshift(task) }
    const game = await fixture(t)
    const site = await gateway(t, game.address, { delay: 40 })
    await use({
      ...site,
      start: (id, first_name, text) => game.update({ message: { chat: { id, type: 'private' }, from: { id, first_name }, text } }),
      async enter(id, first_name, expected = 'menu') {
        const context = await browser.newContext({ ...contextOptions, reducedMotion: 'reduce' })
        t.after(() => context.close())
        const page = await context.newPage()
        page.errors = []
        page.heard = []
        page.on('websocket', socket => socket.on('framereceived', ({ payload }) => page.heard.push(JSON.parse(payload))))
        page.on('pageerror', error => page.errors.push(error.message))
        page.on('console', message => message.type() === 'error' && /Content.Security/i.test(message.text()) && page.errors.push(message.text()))
        const link = await game.launch({ id, first_name })
        await page.goto(link.href.replace(config.VESTIARIO_ORIGIN, site.url))
        if (expected !== 'any') await screen(page, expected)
        return page
      },
    })
    for (const task of cleanup) await task()
  },
})
const screen = (page, name, options) => expect(page.locator('#stage')).toHaveAttribute('data-screen', name, options)
const lobby = async page => {
  await page.locator('#menu [data-go=rooms]').click()
  await expect(page.locator('#room-list li')).toHaveCount(2)
}
async function create(page, seconds = 30) {
  await page.locator('#room-list [data-go=create]').first().click()
  await page.locator(`[name=roomDuration][value="${seconds}"]`).check()
  await page.locator('#create [name=roomCharacter][value=sanches]').check()
  await page.locator('#create [type=submit]').click()
  await screen(page, 'waiting')
}
const shot = async (page, name) => process.env.SHOTS && page.screenshot({ path: `${process.env.SHOTS}/${name}.png` })

test('duas pessoas jogam uma partida inteira, pedem revanche e entram no ranking', async ({ club }) => {
  test.setTimeout(150_000)
  const ana = await club.enter(1, 'Ana')
  const beto = await club.enter(2, 'Beto')
  await lobby(ana)
  await lobby(beto)
  await shot(ana, 'salas-livres')
  await ana.locator('#room-list [data-go=create]').first().click()
  await shot(ana, 'criar')
  await ana.locator('#create [data-go=rooms]').click()
  await create(ana)
  await shot(ana, 'esperando')
  await expect(ana.locator('#waiting-info')).toHaveText('Partida de 30 segundos. Você joga com Mini Lucas Alberto.')
  const open = beto.locator('#room-list li').first()
  await expect(open).toContainText('Ana')
  await expect(open).toContainText('30 s · você joga com Gilson LeitDepay')
  await shot(beto, 'salas-aberta')
  await open.locator('button').click()
  for (const page of [ana, beto]) {
    await screen(page, 'play')
    await expect(page.locator('#n0')).toHaveText('Ana')
    await expect(page.locator('#n1')).toHaveText('Beto')
    await expect(page.locator('#c0')).toHaveText('Mini Lucas Alberto')
    await expect(page.locator('#clock')).toHaveText('30')
  }
  await ana.waitForTimeout(2500)
  await shot(ana, 'contagem')
  await expect.poll(() => beto.locator('#clock').textContent().then(Number), { timeout: 15000 }).toBeLessThan(30)
  // Only the page of who opens the menu shows it. The clock never stops.
  await ana.locator('#pause-btn').click()
  await expect(ana.locator('#pause-title')).toHaveText('O jogo continua!')
  await expect(ana.locator('#restart')).toBeHidden()
  const clock = Number(await ana.locator('#clock').textContent())
  await expect.poll(() => ana.locator('#clock').textContent().then(Number)).toBeLessThan(clock)
  await ana.locator('#resume').click()
  // Ana runs at the goal and keeps kicking. Beto stays out of the way.
  await ana.keyboard.down('ArrowRight')
  await beto.keyboard.down('ArrowRight')
  let shown = false
  const over = page => page.locator('#stage').getAttribute('data-screen').then(name => name === 'result')
  while (!await over(ana)) {
    await ana.keyboard.press('Space', { delay: 60 })
    if (!shown && Number(await ana.locator('#clock').textContent()) < 22) {
      shown = true
      await shot(ana, 'jogo-ana')
      await shot(beto, 'jogo-beto')
    }
    await ana.waitForTimeout(150)
  }
  await screen(beto, 'result')
  // Still hitting the kick key must not ask for a rematch.
  await ana.keyboard.press('Space')
  await ana.keyboard.press('Space')
  await expect(ana.locator('#again')).toBeVisible()
  await expect(ana.locator('#rematch')).toBeHidden()
  const score = await ana.locator('#res-score').textContent()
  await expect(beto.locator('#res-score')).toHaveText(score)
  const [home, away] = score.split(' x ').map(Number)
  // What Beto's page heard from the server: Ana crossed the field and hit the ball.
  expect(Math.max(...beto.heard.filter(m => m.t === 's').map(m => m.w[4][0]))).toBeGreaterThan(900)
  expect(beto.heard.filter(m => m.t === 'e').flatMap(m => m.list).filter(e => e.type === 'kick' && e.side === 0).length).toBeGreaterThan(0)
  await expect(ana.locator('#res-title')).toHaveText(home > away ? 'Vitória!' : home < away ? 'Derrota' : 'Empate')
  await expect(ana.locator('#res-rank')).toContainText('Player x Player:')
  await shot(ana, 'resultado')

  await ana.locator('#see-rank').click()
  await expect(ana.locator('#tab-duels')).toBeChecked()
  await expect(ana.locator('#rank-duels tr')).toHaveCount(2)
  await expect(ana.locator('#rank-duels tr.me td').nth(1)).toHaveText('Ana')
  await shot(ana, 'ranking-duelos')
  await ana.locator('#tab-cpu').check()
  await expect(ana.locator('#rank-status')).toContainText('Ninguém balançou a rede')
  await ana.locator('#ranking [data-go=menu]').click()

  await ana.locator('#again').click()
  await expect(ana.locator('#rematch')).toHaveText('Esperando Beto aceitar…')
  await expect(beto.locator('#rematch')).toHaveText('Ana quer revanche!')
  await beto.locator('#again').click()
  await screen(ana, 'play')
  await screen(beto, 'play')
  await expect(ana.locator('#s0')).toHaveText('0')
  // Giving up counts as a defeat and frees the room.
  await beto.locator('#pause-btn').click()
  await beto.locator('#quit').click()
  await screen(beto, 'rooms')
  await expect(beto.locator('#room-list .free')).toHaveCount(2)
  await screen(ana, 'result')
  await expect(ana.locator('#res-title')).toHaveText('Vitória!')
  await expect(ana.locator('#rematch')).toHaveText('Beto saiu da sala.')
  await expect(ana.locator('#again')).toBeHidden()
  await ana.locator('#res-exit').click()
  await screen(ana, 'rooms')
  expect([...ana.errors, ...beto.errors]).toEqual([])
})

test('com duas salas ocupadas não dá para criar outra, e fechar uma libera a vaga', async ({ club }) => {
  const [ana, beto, caio] = [await club.enter(1, 'Ana'), await club.enter(2, 'Beto'), await club.enter(3, 'Caio')]
  for (const page of [ana, beto, caio]) await lobby(page)
  await create(ana, 120)
  // Caio already had the form open when the last room was taken.
  await caio.locator('#room-list [data-go=create]').click()
  await create(beto, 45)
  await caio.locator('#create [type=submit]').click()
  await screen(caio, 'rooms')
  await expect(caio.locator('#rooms-status')).toContainText('As salas estão todas ocupadas')
  await expect(caio.locator('#room-list li')).toHaveText([/Ana.*120 s/, /Beto.*45 s/])
  await expect(caio.locator('#room-list [data-go=create]')).toHaveCount(0)
  await ana.locator('#cancel-room').click()
  await screen(ana, 'rooms')
  await expect(caio.locator('#room-list .free')).toHaveCount(1)
})

test('a conexão cai no meio da partida e volta sozinha', async ({ club }) => {
  const [ana, beto] = [await club.enter(1, 'Ana'), await club.enter(2, 'Beto')]
  await lobby(ana)
  await lobby(beto)
  await create(ana, 60)
  await beto.locator('#room-list .btn.main').click()
  const clock = page => page.locator('#clock').textContent().then(Number)
  await expect.poll(() => clock(ana), { timeout: 15000 }).toBeLessThan(59)
  await beto.context().setOffline(true)
  club.cut()
  // Without a WebSocket close event, the client checks for 6s of silence once per second.
  await expect(beto.locator('#net-note')).toContainText('Sem conexão', { timeout: 10000 })
  await beto.context().setOffline(false)
  await expect(ana.locator('#net-note')).toBeHidden({ timeout: 15000 })
  await expect(beto.locator('#net-note')).toBeHidden({ timeout: 15000 })
  const before = await clock(beto)
  await expect.poll(() => clock(beto), { timeout: 15000 }).toBeLessThan(before)
  await screen(ana, 'play')
  await screen(beto, 'play')
})

test('as telas do multiplayer cabem em pé e deitado', async ({ club }) => {
  const ana = await club.enter(1, 'Ana')
  const beto = await club.enter(2, 'Wellington Vasconcel')
  await lobby(beto)
  await create(beto)
  for (const [width, height] of [[320, 480], [390, 560], [430, 932], [568, 320], [844, 390], [1280, 720]]) {
    await ana.setViewportSize({ width, height })
    const fits = async name => {
      await screen(ana, name)
      await expect.poll(() => ana.evaluate(id => [...document.querySelectorAll(`#${id} .sheet, #${id} .btn, #${id} li, #${id} #room-hint`)]
        .filter(node => node.offsetWidth).filter(node => {
          const { left, top, right, bottom } = node.getBoundingClientRect()
          return left < -1 || top < -1 || right > innerWidth + 1 || bottom > innerHeight + 1
        }).map(node => node.textContent), name), `${name} em ${width}×${height}`).toEqual([])
      await shot(ana, `cabe-${name}-${width}`)
    }
    await fits('menu')
    await lobby(ana)
    await fits('rooms')
    await create(ana)
    await fits('waiting')
    await ana.locator('#cancel-room').click()
    await ana.locator('#room-list [data-go=create]').click()
    await fits('create')
    await ana.locator('#create [data-go=rooms]').click()
    await ana.locator('#rooms [data-go=menu]').click()
  }
})

test('quem chega por convite entra direto na sala, e uma terceira pessoa assiste', async ({ club }) => {
  test.setTimeout(120_000)
  const [ana, caio] = [await club.enter(1, 'Ana'), await club.enter(3, 'Caio')]
  await lobby(ana)
  await create(ana)
  // In a browser the invitation opens Telegram's own page in another tab.
  await ana.evaluate(() => { window.open = (url, target) => { window.opened = [url, target] } })
  await ana.locator('#invite').click()
  const [address, target] = await ana.evaluate(() => window.opened)
  const share = new URL(address)
  expect([share.origin + share.pathname, target]).toEqual(['https://t.me/share/url', '_blank'])
  const link = new URL(share.searchParams.get('url'))
  expect(link.href).toMatch(/^https:\/\/t\.me\/fliperamatestbot\?start=vestiario-[a-f0-9]{12}$/)
  expect(share.searchParams.get('text')).toContain('30 segundos')
  await shot(ana, 'convite')
  // The menu tells who is waiting.
  await caio.reload()
  await screen(caio, 'menu')
  await expect(caio.locator('#room-hint')).toHaveText('Ana espera um rival!')
  await shot(caio, 'menu-aviso')
  // Ana leaves the game to send the message. Beto follows the link before Ana is back.
  const code = link.searchParams.get('start')
  await ana.context().close()
  await club.start(2, 'Beto', '/start ' + code)
  const beto = await club.enter(2, 'Beto', 'rooms')
  await expect(beto.locator('#rooms-status')).toContainText('Ana saiu por um instante')
  const back = await club.enter(1, 'Ana', 'any')
  await screen(back, 'play')
  await screen(beto, 'play')
  await expect(beto.locator('#n1')).toHaveText('Beto')

  await lobby(caio)
  const live = caio.locator('#room-list li').first()
  await expect(live).toContainText('Ana x Beto')
  await shot(caio, 'salas-assistir')
  await live.getByRole('button', { name: 'Assistir' }).click()
  await screen(caio, 'play')
  await expect(caio.locator('#watch-note')).toBeVisible()
  await expect(caio.locator('#touch')).toBeHidden()
  const size = caio.viewportSize()
  await caio.setViewportSize({ width: 390, height: 844 })
  await expect(caio.locator('#stage')).toHaveAttribute('data-layout', 'portrait')
  await expect(caio.locator('#touch')).toBeHidden()
  await screen(caio, 'play')
  await caio.setViewportSize(size)
  await back.keyboard.down('ArrowRight')
  await expect.poll(() => caio.heard.filter(m => m.t === 's').at(-1).w[4][0], { timeout: 15000 }).toBeGreaterThan(700)
  await shot(caio, 'assistindo')
  // Leaving the stands does not stop the match.
  await caio.locator('#pause-btn').click()
  await expect(caio.locator('#pause-title')).toHaveText('Assistindo')
  await caio.locator('#quit').click()
  await screen(caio, 'rooms')
  await screen(beto, 'play')
  await caio.getByRole('button', { name: 'Assistir' }).click()
  await screen(caio, 'play')
  // Everyone drops and comes back alone, each to their own place.
  club.cut()
  for (const page of [back, beto, caio]) await expect(page.locator('#net-note')).toBeHidden({ timeout: 15000 })
  await expect.poll(() => caio.heard.filter(m => m.t === 'start').length, { timeout: 15000 }).toBe(3)
  await beto.locator('#pause-btn').click()
  await beto.locator('#quit').click()
  await screen(caio, 'result')
  await expect(caio.locator('#res-title')).toHaveText('Fim de jogo')
  await expect(caio.locator('#res-rank')).toHaveText('Ana venceu.')
  await expect(caio.locator('#again')).toBeHidden()
  await shot(caio, 'fim-plateia')
  expect([...caio.errors, ...beto.errors, ...back.errors]).toEqual([])
})

test('nos aplicativos do Telegram o convite não fecha o jogo', async ({ club }) => {
  const ana = await club.enter(1, 'Ana')
  await lobby(ana)
  await create(ana)
  const sent = agent => ana.evaluate(async userAgent => {
    const calls = []
    Object.defineProperty(navigator, 'userAgent', { value: userAgent, configurable: true })
    window.TelegramWebviewProxy = { postEvent: (...event) => calls.push(event) }
    document.getElementById('invite').click()
    return calls
  }, agent)
  expect(await sent('Mozilla/5.0 (Linux; Android 16) Mobile')).toEqual([['share_game', '{}']])
  expect(await sent('Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X)')).toEqual([['share_game', '{}']])
  const [[name, data]] = await sent('Mozilla/5.0 (Windows NT 10.0) TDesktop')
  expect(name).toBe('web_app_open_tg_link')
  expect(JSON.parse(data).path_full).toMatch(/^\/share\/url\?url=https%3A%2F%2Ft\.me%2F/)
  // Old WebViews have no clipboard permission. The button still copies or shows the link.
  await ana.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('negado')) }, configurable: true })
    document.execCommand = () => { window.copied = document.activeElement.value; return true }
  })
  await ana.locator('#copy-invite').click()
  await expect(ana.locator('#invite-status')).toHaveText('Convite copiado. Cole em uma conversa.')
  expect(await ana.evaluate(() => window.copied)).toMatch(/sala, partida de 30 segundos\. https:\/\/t\.me\/fliperamatestbot\?start=vestiario-/)
  await screen(ana, 'waiting')
})

test('no servidor local, a sala de dev não oferece convite', async ({ page }) => {
  const cleanup = []
  const game = await fixture({ after: task => cleanup.unshift(task) }, { FLIPERAMA_DEV: '1' })
  try {
    await page.goto(game.address() + mount + '/')
    await screen(page, 'menu')
    await lobby(page)
    await create(page)
    await expect(page.locator('#invite')).toBeHidden()
    await expect(page.locator('#copy-invite')).toBeHidden()
    await page.locator('#cancel-room').click()
    await screen(page, 'rooms')
  } finally {
    for (const task of cleanup) await task()
  }
})
