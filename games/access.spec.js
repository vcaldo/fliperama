import { once } from 'node:events'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, expect } from '@playwright/test'
import { openGame } from '../tests/open-game.js'
import { createFliperamaServer } from '../server/server.js'
import { games } from '../server/games.js'
import { piruckle } from './piruckle/server.js'
import { fixture, message } from './piruckle/tests/fixture.js'
import { vestiario } from './vestiario/index.js'
import { gateway } from './vestiario/tests/fixture.js'
import { setSeed } from './submare/tests/play.js'
import { defeat } from './submare/tests/course.js'

const catalog = [
  ['hugatto', 'Hugatto', '#telegram-name'],
  ['vestiario', 'Um Dia no Vestiário', '#telegram-name'],
  ['piruckle', 'Piruckle', '#name'],
  ['tabelinha', 'Tabelinha', '#name'],
  ['submare', 'Submaré', '#name'],
]

for (const [game, title, identity] of catalog) {
  test(game + ' exige o cartão, troca o código e mantém a conta no navegador', async ({ page }) => {
    const app = await fixture({ withVestiario: true, TABELINHA_ORIGIN: 'https://tabelinha.test' })
    const cleanup = [() => app.close()]
    try {
      if (game === 'piruckle') await app.update({ message: message('Zumpa') })
      await app.update({ callback_query: { id: 'click', game_short_name: game, from: { id: 21, first_name: 'Bia' } } })
      const url = new URL(app.calls.at(-1).url)
      const target = game === 'piruckle' ? app.host : game === 'vestiario' ? app.vest : app.shared
      const site = await gateway({ after: fn => cleanup.unshift(fn) }, () => target, { origin: url.origin })
      const entry = site.url + url.pathname
      await page.goto(entry)
      await expect(page.getByRole('heading')).toHaveText(title)
      await expect(page.getByText('Abra este jogo pelo Telegram')).toBeVisible()
      await expect(page.getByRole('link', { name: 'Abrir no Telegram' })).toHaveAttribute('href',
        'https://t.me/fliperamagamesbot?game=' + game)
      await expect(page.locator(identity)).toHaveCount(0)
      await openGame(page, game, () => page.goto(entry + url.hash))
      await expect(page.locator(identity)).toHaveText('Bia')
      await expect(page).toHaveURL(entry)
      await openGame(page, game, () => page.reload())
      await expect(page.locator(identity)).toHaveText('Bia')
      // Simulate a browser that still has the previous, API-only cookie.
      const [cookie] = await page.context().cookies(entry)
      await page.context().clearCookies()
      const path = cookie.path + (game === 'piruckle' ? 'api' : 'api/telegram')
      await page.context().addCookies([{ ...cookie, path }])
      await openGame(page, game, () => page.reload())
      await expect(page.locator(identity)).toHaveText('Bia')
      expect((await page.context().cookies(entry)).length).toBe(1)
      app.advance(12 * 60 * 60 * 1000)
      await page.reload()
      await expect(page.getByText('Abra este jogo pelo Telegram')).toBeVisible()
    } finally {
      for (const close of cleanup) await close()
    }
  })
}

test('dev completa as cinco partidas com placares locais e sem Telegram', async ({ page }) => {
  test.setTimeout(120_000)
  const dir = await mkdtemp(join(tmpdir(), 'fliperama-dev-'))
  const server = createFliperamaServer({ FLIPERAMA_DEV: '1', FLIPERAMA_DATA_DIR: dir }, {
    registry: [...games, vestiario, piruckle],
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  try {
    const origin = 'http://127.0.0.1:' + server.address().port
    const external = []
    await page.route('**/*', route => {
      if (new URL(route.request().url()).origin === origin) return route.continue()
      external.push(route.request().url())
      return route.abort()
    })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const time = Date.now()
    await page.clock.install({ time })
    await page.clock.pauseAt(time + 1000)
    async function tick(ms) {
      for (; ms > 0; ms -= 100) await page.clock.fastForward(Math.min(100, ms))
    }
    const open = async (id, selector) => {
      await page.goto(origin + '/games/' + id + '/')
      await expect(page.locator(selector)).toHaveText('dev')
      await expect(page.getByRole('textbox')).toHaveCount(0)
    }
    await open('hugatto', '#telegram-name')
    await page.click('#play')
    await tick(1800)
    await expect(page.locator('#save-status')).toContainText('Salvo!')
    await page.click('#over-ranking')
    await expect(page.locator('#standings bdi')).toHaveText('dev')

    await open('vestiario', '#telegram-name')
    await page.click('#menu [data-go=setup]')
    await page.locator('[name=duration][value="30"]').check()
    await page.click('#setup-form [type=submit]')
    for (let i = 0; i < 80 && !await page.locator('#see-rank').isVisible(); i++) await tick(1000)
    await expect(page.locator('#res-rank')).toContainText('Posição')
    await page.click('#see-rank')
    await expect(page.locator('#rank-cpu tr.me')).toContainText('dev')

    await open('frisbee', '#name')
    await page.click('#start')
    for (let i = 0; i < 3; i++) {
      await tick(275)
      await page.keyboard.press('Space')
      await tick(275)
      await page.keyboard.press('Space')
      await tick(11200)
      await page.click('#next')
    }
    await expect(page.locator('#position')).toContainText('1º no ranking')
    await page.click('#result-board')
    await expect(page.locator('#rows .me')).toContainText('dev')

    await open('submare', '#name')
    await page.evaluate(setSeed, defeat.seed)
    await page.click('#start')
    await page.keyboard.down('ArrowDown')
    await page.keyboard.down('Space')
    await tick(30_000)
    await page.keyboard.up('ArrowDown')
    await page.keyboard.up('Space')
    await expect(page.locator('#status')).toContainText('1º no ranking')
    await page.click('#result .ranking')
    await expect(page.locator('#rows [aria-current]')).toContainText('dev')

    await open('piruckle', '#name')
    for (let i = 1; i <= 7; i++) {
      await page.keyboard.type('zzzzzzz')
      await page.keyboard.press('Enter')
      await expect(page.locator('#board [data-mark]')).toHaveCount(7 * i)
    }
    await page.click('#show-ranking')
    await expect(page.locator('#scores [aria-current]')).toContainText('dev')
    expect(external).toEqual([])
  } finally {
    await new Promise(resolve => server.close(resolve))
    await rm(dir, { recursive: true, force: true, maxRetries: 3 })
  }
})
