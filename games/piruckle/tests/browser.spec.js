import { test as base, expect } from '@playwright/test'
import { fixture, message, mount, origin } from './fixture.js'

// Use the real two HTTP servers, with a simulated Bot API and an HTTPS test
// origin. Never send a webhook update or a guess to an external installation.
const test = base.extend({
  app: async ({ page }, use) => {
    const app = await fixture()
    try {
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.route(origin + '/**', async route => {
        const req = route.request()
        const incoming = await req.allHeaders()
        const cookies = await page.context().cookies(req.url())
        const response = await fetch(app.host + new URL(req.url()).pathname, {
          method: req.method(), body: req.postData(),
          headers: {
            'Content-Type': incoming['content-type'] || '',
            Cookie: cookies.map(c => c.name + '=' + c.value).join('; '), Origin: origin,
          },
        })
        const headers = Object.fromEntries(response.headers)
        // WebKit does not store Set-Cookie on intercepted HTTPS responses.
        if (headers['set-cookie']) {
          const [name, value] = headers['set-cookie'].split(';')[0].split('=')
          await page.context().addCookies([{ name, value, domain: new URL(origin).hostname,
            path: mount + '/', secure: true, httpOnly: true, sameSite: 'Strict' }])
          delete headers['set-cookie']
        }
        await route.fulfill({ status: response.status, headers, body: Buffer.from(await response.arrayBuffer()) })
      })
      await use(app)
    } finally {
      await app.close()
    }
  },
})

async function inside(page) {
  await expect.poll(() => page.evaluate(() => {
    const visible = ['#board', '#status', '#hint', '#keyboard', '#game h1', '#help', '#ranking', '.details']
    return visible.filter(selector => {
      const r = document.querySelector(selector).getBoundingClientRect()
      return r.width < 1 || r.height < 1 || r.x < -1 || r.y < -1 ||
        r.right > innerWidth + 1 || r.bottom > innerHeight + 1
    })
  })).toEqual([])
}

test('link sem código, base esgotada e tentativa de reutilizar o código', async ({ app, page }) => {
  await page.goto(origin + mount + '/telegram')
  await expect(page.locator('body')).toContainText('Abra este jogo pelo Telegram')
  await expect(page.locator('#game')).toBeHidden()
  const url = await app.launch()
  await page.goto(url)
  await expect(page.locator('#notice')).toContainText('indisponível')
  await app.update({ message: message('Zumpa') })
  await page.locator('#retry').click()
  await expect(page.locator('#game')).toBeVisible()
  await page.goto('about:blank')
  await page.goto(url)
  await expect(page.locator('#notice')).toContainText('Volte ao Telegram')
  await expect(page.locator('#game')).toBeHidden()
  await page.reload()
  await expect(page.locator('body')).toContainText('Abra este jogo pelo Telegram')
})

test('dica preserva o rascunho e as tentativas, persiste ao recarregar e some no fim', async ({ app, page }) => {
  await app.update({ message: message('Frííítux no coração, muito teste!') })
  await page.goto(await app.launch())
  const button = page.getByRole('button', { name: '💡 Dica' })
  const dialog = page.locator('#hint-panel')
  await expect(button).toBeVisible()
  await expect(dialog).toBeHidden()
  await page.keyboard.type('xx')
  await button.click()
  await expect(dialog).toBeVisible()
  const clue = await page.locator('#hint-text').innerText()
  expect(clue).toContain('coração')
  expect(clue.match(/████/g)).toHaveLength(3)
  await expect(dialog).not.toContainText(/frí|2025|JoãO/i)
  await page.keyboard.type('ab')
  await dialog.locator('.close').click()
  await expect(page.locator('.active')).toHaveText('XX')
  await expect(page.locator('#status')).toContainText('1 de 6')
  await page.keyboard.type('xxxx')
  await page.keyboard.press('Enter')
  await expect(page.locator('#status')).toContainText('2 de 6')
  await page.reload()
  await button.click()
  await expect(page.locator('#hint-text')).toHaveText(clue)
  await dialog.locator('.close').click()
  await page.keyboard.type('fritux')
  await page.keyboard.press('Enter')
  await expect(page.locator('#score')).toContainText('5 pontos')
  await page.locator('#result-panel .close').click()
  await expect(page.locator('#hint')).toBeHidden()
})

test('teclado de toque e físico, rotação, retomada, revelação e ranking', async ({ app, page, hasTouch }) => {
  const text = 'Pírúckle! <img src=x>'
  await app.update({ message: message(text) })
  const url = await app.launch()
  const paths = []
  page.on('request', req => paths.push(req.url()))
  await page.goto(url)
  await expect(page).toHaveURL(origin + mount + '/telegram')
  await expect(page.locator('#name')).toHaveText('JoãO Silva')
  expect(paths.every(path => !path.includes('#code='))).toBe(true)
  expect(await page.evaluate(() => document.cookie)).toBe('')
  await expect(page.locator('#board .row')).toHaveCount(7)
  await expect(page.locator('.active b')).toHaveCount(8)
  await expect(page.locator('#source')).toBeEmpty()
  for (const [width, height] of [[320, 480], [568, 320], [844, 390], [390, 844]]) {
    await page.setViewportSize({ width, height })
    await inside(page)
  }
  await page.locator('#help').click()
  await expect(page.locator('#help-panel')).toContainText('7 tentativas')
  await page.locator('#help-panel .close').click()
  await page.locator('#enter').click()
  await expect(page.locator('#status')).toContainText('8 letras')
  const tap = async key => {
    const button = page.locator(`button[data-letter="${key}"]`)
    if (hasTouch) await button.tap()
    else await button.click()
  }
  await tap('a')
  await page.locator('#back').click()
  for (const key of 'pppppppp') await tap(key)
  await page.locator('#enter').click()
  await expect(page.locator('#board [data-mark=correct]')).toHaveCount(1)
  await expect(page.locator('#board [data-mark=absent]')).toHaveCount(7)
  await expect(page.locator('button[data-letter=p]')).toHaveAttribute('data-mark', 'correct')
  await page.reload()
  await expect(page.locator('#status')).toContainText('2 de 7')
  await page.keyboard.type('piruckle')
  await page.keyboard.press('Enter')
  await expect(page.locator('#score')).toContainText('6 pontos')
  await expect(page.locator('#original')).toContainText('Pírúckle')
  await expect(page.locator('#source')).toHaveText(text)
  await expect(page.locator('#source img')).toHaveCount(0)
  await expect(page.locator('#source-date')).toContainText('2025')
  await page.locator('#show-ranking').click()
  await expect(page.locator('#scores [aria-current]')).toContainText('JoãO Silva')
  await expect(page.locator('#scores [aria-current]')).toContainText('6 pts')
  await page.locator('#ranking-panel .close').click()
  await page.reload()
  await expect(page.locator('#result-panel')).toBeVisible()
  await expect(page.locator('#keyboard')).toBeHidden()
})

test('desafio muda com a tela aberta, derrota e sessão expirada', async ({ app, page }) => {
  await app.update({ message: message('Zumpa') })
  await page.goto(await app.launch())
  await expect(page.locator('.active b')).toHaveCount(5)
  await page.locator('#hint').click()
  await expect(page.locator('#hint-text')).toHaveText('████')
  await expect(page.locator('#no-context')).toBeVisible()
  await page.locator('#hint-panel .close').click()
  await app.update({ message: message('Puxa', 22) })
  app.advance(31_000)
  await page.keyboard.type('zumpa')
  await page.keyboard.press('Enter')
  await expect(page.locator('.active b')).toHaveCount(4)
  for (let i = 1; i <= 6; i++) {
    await page.keyboard.type('zzzz')
    await page.keyboard.press('Enter')
    await expect(page.locator('#board [data-mark]')).toHaveCount(4 * i)
  }
  await expect(page.locator('#score')).toContainText('0 pontos')
  await expect(page.locator('#source')).toHaveText('Puxa')
  app.advance(12 * 60 * 60 * 1000)
  await page.locator('#show-ranking').click()
  await expect(page.locator('#notice')).toContainText('Volte ao Telegram')
  await expect(page.locator('#game')).toBeHidden()
})
