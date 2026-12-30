import { test, expect } from '@playwright/test'
import { SKINS } from '../public/js/skins.js'
import { RIVALS } from '../public/js/game.js'
import { SCENES } from '../public/js/scenes.js'

const state = (page, screen) => expect(page.locator('#app')).toHaveAttribute('data-screen', screen)
const screenTap = async (page, touch) => {
  const { width, height } = page.viewportSize()
  const input = touch ? page.touchscreen : page.mouse
  await input[touch ? 'tap' : 'click'](Math.round(width * .65), Math.round(height * .64))
}

// Split time advances into short frames so the browser's long-frame pause
// behaves exactly like production. No test hooks in the game are required.
async function tick(page, ms) {
  while (ms > 0) {
    await page.clock.fastForward(Math.min(160, ms))
    ms -= 160
  }
}

test.beforeEach(async ({ page }) => {
  // Never publish synthetic runs when checking a deployed site.
  if (process.env.BASE_URL) await page.route(/\/api\/(?:telegram\/)?scores$/, route => {
    if (route.request().method() === 'POST') return route.fulfill({ json: { id: 1, scores: [] } })
    return route.continue()
  })
  const time = new Date('2026-03-01T10:00:00Z')
  await page.clock.install({ time })
  await page.clock.pauseAt(new Date(time.getTime() + 1000))
  await page.goto('/games/hugatto/')
  await state(page, 'menu')
  await tick(page, 100)
})

test('início, todos os trajes e as preferências salvas', async ({ page }) => {
  await expect(page.getByRole('heading', { name: 'Hugatto' })).toBeVisible()
  await expect(page.locator('#best')).toHaveText('0')
  await expect(page.locator('#skins [data-skin]')).toHaveCount(SKINS.length)
  for (const skin of SKINS) {
    await expect(page.locator('#outfit-name')).toHaveText(skin.label)
    await expect(page.locator('#hero')).toHaveJSProperty('complete', true)
    await expect(page.locator('#hero')).toHaveJSProperty('naturalWidth', 200)
    await page.locator('#next').click()
  }
  await expect(page.locator('#outfit-name')).toHaveText(SKINS[0].label)
  await page.locator('#previous').click()
  await expect(page.locator('#outfit-name')).toHaveText(SKINS.at(-1).label)
  await page.locator('#sound').click()
  await expect(page.locator('#sound')).toHaveAttribute('aria-pressed', 'false')
  await state(page, 'menu')
  await page.reload()
  await state(page, 'menu')
  await expect(page.locator('#outfit-name')).toHaveText(SKINS.at(-1).label)
  await expect(page.locator('#sound')).toHaveAttribute('aria-pressed', 'false')
  await page.keyboard.press('ArrowRight')
  await expect(page.locator('#outfit-name')).toHaveText(SKINS[0].label)
})

test('a tela inicial sorteia um cenário a cada carregamento e mantém a escolha ao voltar', async ({ page }) => {
  await page.addInitScript(() => {
    Math.random = () => Number(sessionStorage.getItem('menu-random'))
    window.menuBackdrops = []
    const draw = CanvasRenderingContext2D.prototype.drawImage
    CanvasRenderingContext2D.prototype.drawImage = function (image, ...args) {
      if (this.canvas.id === 'game' && document.getElementById('app').dataset.screen === 'menu' &&
          /\/scenes\/[^/]+\.webp$/.test(image.src)) {
        const name = image.src.split('/').pop()
        if (window.menuBackdrops.at(-1) !== name) window.menuBackdrops.push(name)
      }
      return draw.call(this, image, ...args)
    }
  })
  for (const [random, expected] of [[0, 'rio.webp'], [.99, 'podcast.webp']]) {
    await page.evaluate(value => sessionStorage.setItem('menu-random', value), random)
    await page.reload()
    await state(page, 'menu')
    await expect.poll(async () => {
      await tick(page, 100)
      return page.evaluate(() => window.menuBackdrops)
    }).toEqual([expected])
  }
  await page.locator('#play').click()
  await expect(page.locator('#level-badge')).toHaveAttribute('title', 'Rio de Janeiro')
  await page.locator('#pause').click()
  await page.locator('#home').click()
  await state(page, 'menu')
  await tick(page, 100)
  expect(await page.evaluate(() => window.menuBackdrops)).toEqual(['podcast.webp'])
})

test('galeria permite escolher o Marista, fechar e decolar pelo teclado', async ({ page }) => {
  await page.locator('#wardrobe').click()
  await expect(page.locator('#gallery')).toBeVisible()
  await page.getByRole('button', { name: 'Marista' }).click()
  await expect(page.locator('#gallery')).toBeHidden()
  await expect(page.locator('#outfit-name')).toHaveText('Marista')
  await expect(page.locator('#hero')).toHaveAttribute('src', /marista\.webp$/)
  await page.locator('#wardrobe').click()
  await page.getByRole('button', { name: 'Sortear' }).click()
  await expect(page.locator('#outfit-name')).not.toHaveText('Marista')
  await page.locator('#wardrobe').click()
  await page.locator('#close').click()
  await page.locator('#next').click()
  await page.keyboard.press('Space')
  await state(page, 'playing')
})

test('Hugo 99 Táxi aparece no resultado e a miniatura acompanha o nome da pessoa no ranking', async ({ page }) => {
  const runs = []
  await page.route(/\/api\/(?:telegram\/)?scores$/, route => {
    if (route.request().method() === 'POST') runs.push({ ...route.request().postDataJSON(), name: 'dev' })
    return route.fulfill({ json: { id: runs.length, scores: runs.map((r, i) => ({ ...r, id: i + 1 })) } })
  })
  for (const { id, label } of [{ id: 'taxi', label: '99 Táxi' }, { id: 'mago', label: 'Mago' }]) {
    await page.locator('#wardrobe').click()
    await page.getByRole('button', { name: label, exact: true }).click()
    await expect(page.locator('#hero')).toHaveAttribute('alt', 'Hugo ' + label)
    await page.locator('#play').click()
    await tick(page, 1800)
    await state(page, 'over')
    await expect(page.locator('#result-outfit')).toHaveText('Hugo ' + label)
    await expect(page.locator('#result-hero')).toHaveAttribute('src', new RegExp('/' + id + '\\.webp$'))
    await expect(page.locator('#save-status')).toContainText('Salvo!')
    await page.locator('#home').click()
  }
  await page.locator('#open-ranking').click()
  await expect(page.locator('#standings bdi')).toHaveText(['dev', 'dev'])
  await expect(page.locator('#standings img')).toHaveCount(2)
  await expect(page.locator('#standings img').first()).toHaveAttribute('alt', 'Hugo 99 Táxi')
  await expect(page.locator('#standings img').last()).toHaveAttribute('alt', 'Hugo Mago')
  await expect(page.locator('#standings')).not.toContainText('99 Táxi')
  await expect(page.locator('#standings img').first()).toHaveJSProperty('naturalWidth', 200)
})

test('voo, ponto, recorde, queda, reinício e volta ao menu', async ({ page, hasTouch }) => {
  await page.getByRole('button', { name: 'Jogar', exact: true }).click()
  await state(page, 'playing')
  // Two impulses clear the faster first pair, then there is room to fall
  // to the ground before the next tower arrives.
  await tick(page, 675)
  await screenTap(page, hasTouch)
  await tick(page, 650)
  await page.keyboard.press('Space')
  await tick(page, 595)
  await expect(page.locator('#score')).toHaveText('0')
  await tick(page, 300)
  await expect(page.locator('#score')).toHaveText('1')
  await expect(page.locator('#best')).toHaveText('1')
  await tick(page, 1800)
  await state(page, 'over')
  await expect(page.locator('#reason')).toHaveText('Hugo caiu no chão!')
  await expect(page.locator('#points')).toHaveText('1')
  await expect(page.locator('#best-label')).toHaveText('Novo recorde!')
  await page.getByRole('button', { name: 'Jogar de novo' }).click()
  await state(page, 'playing')
  await expect(page.locator('#score')).toHaveText('0')
  await tick(page, 1700)
  await state(page, 'over')
  await expect(page.locator('#high')).toHaveText('1')
  await page.locator('#home').click()
  await state(page, 'menu')
  await page.reload()
  await state(page, 'menu')
  await expect(page.locator('#best')).toHaveText('1')
})

test('espaço, colisão com uma torre e nova partida', async ({ page, hasTouch }) => {
  await page.keyboard.press('Space')
  await state(page, 'playing')
  for (let i = 0; i < 7; i++) {
    await tick(page, 220)
    await screenTap(page, hasTouch)
  }
  await tick(page, 550)
  await state(page, 'over')
  const reason = await page.locator('#reason').textContent()
  expect(RIVALS.some(name => reason.startsWith(name))).toBe(true)
  await expect(page.locator('#points')).toHaveText('0')
  await page.keyboard.press('Space')
  await state(page, 'playing')
})

test('pausa congela o voo, inclusive ao sair da janela', async ({ page, hasTouch }) => {
  await screenTap(page, hasTouch)
  await tick(page, 320)
  await page.locator('#pause').click()
  await tick(page, 2000)
  await state(page, 'paused')
  await page.locator('#again').click()
  await state(page, 'playing')
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  await state(page, 'paused')
  await page.keyboard.press('p')
  await state(page, 'playing')
  await tick(page, 400)
  await state(page, 'playing')
  await page.keyboard.press('Escape')
  await state(page, 'paused')
  await page.locator('#home').click()
  await state(page, 'menu')
})

test('telas estreitas e paisagem mantêm os controles dentro da área visível', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const [width, height] of [[320, 480], [360, 640], [430, 932], [768, 1024], [568, 320], [915, 412], [1280, 720]]) {
    await page.setViewportSize({ width, height })
    await tick(page, 120)
    const result = await page.evaluate(() => {
      const area = q => document.querySelector(q).getBoundingClientRect()
      const visible = q => {
        const { left, top, right, bottom } = area(q)
        return left >= 0 && top >= 0 && right <= innerWidth && bottom <= innerHeight
      }
      return {
        allInside: ['#logo', '#previous', '#next', '#telegram-player', '#open-ranking', '#play', '#sound', '.record', '.hint'].every(visible),
        logoAbove: area('#logo').bottom < area('#hero').top,
        selectorAbove: area('#outfit').bottom < area('#telegram-player').top,
        nameClear: area('#telegram-player').bottom <= area('#play').top || area('#telegram-player').right <= area('#play').left,
        rankingClear: area('#open-ranking').right < area('#sound').left,
        noScroll: document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight,
      }
    })
    expect(result, width + '×' + height).toEqual({
      allInside: true, logoAbove: true, selectorAbove: true, nameClear: true, rankingClear: true, noScroll: true,
    })
    await page.locator('#wardrobe').click()
    const gallery = await page.locator('#gallery').boundingBox()
    expect(gallery.y).toBeGreaterThanOrEqual(0)
    expect(gallery.y + gallery.height).toBeLessThanOrEqual(height)
    await page.locator('#close').click()
    await page.keyboard.press('Space')
    await tick(page, 100)
    const [badge, score] = await Promise.all(['#level-badge', '#score'].map(q => page.locator(q).boundingBox()))
    expect(badge.x + badge.width).toBeLessThan(score.x)
    await tick(page, 1720)
    await state(page, 'over')
    const bounds = await page.locator('#overlay .panel').boundingBox()
    expect(bounds.y).toBeGreaterThanOrEqual(0)
    expect(bounds.y + bounds.height).toBeLessThanOrEqual(height)
    const [home, again] = await page.locator('.choices button').evaluateAll(nodes => nodes.map(n => n.offsetHeight))
    expect(home).toBe(again)
    expect(home).toBeGreaterThanOrEqual(44)
    await page.locator('#home').click()
  }
})

test('a identidade local é fixa e ignora apelidos antigos', async ({ page }) => {
  await page.evaluate(() => localStorage.setItem('hugatto.nome', 'Apelido'))
  await page.reload()
  await state(page, 'menu')
  await expect(page.locator('#telegram-name')).toHaveText('dev')
  await expect(page.getByRole('textbox')).toHaveCount(0)
})

test('uma partida chega ao nível 9, repete os cenários, salva para outro navegador e reinicia', async ({ page, browser }) => {
  test.setTimeout(60_000)
  // Keep the gaps centered and observe the images actually painted on the
  // canvas. All input, collisions and score changes still go through the game.
  await page.evaluate(() => {
    Math.random = () => .5
    window.backgrounds = { sky: [], landmark: [], near: [] }
    window.seamErrors = []
    const edges = {}
    const draw = CanvasRenderingContext2D.prototype.drawImage
    CanvasRenderingContext2D.prototype.drawImage = function (image, ...args) {
      if (this.canvas.id === 'game' && image.src?.includes('/scenes/') &&
          document.getElementById('app').dataset.screen === 'playing') {
        const [, row, , , x, y, width, height] = args
        const [name, dir] = image.src.split('/').reverse()
        const key = dir === 'joins' ? ['sky', 'landmark', 'near'][row / 288] :
          dir === 'scenes' ? 'landmark' : dir
        const previous = edges[key]
        if (x > 0 && (previous?.right !== x || previous.y !== y || previous.height !== height)) {
          window.seamErrors.push({ name, key, previous, x, y, height })
        }
        edges[key] = { right: x + width, y, height }
        // While crossing a join both neighbours may be drawn. Track the
        // piece under the centre pixel of each layer in the actual game.
        if (x <= this.canvas.width / 2 && x + width > this.canvas.width / 2) {
          const track = window.backgrounds[key]
          const id = name.split('.')[0]
          if (track.at(-1) !== id) track.push(id)
        }
      }
      return draw.call(this, image, ...args)
    }
  })
  const name = 'dev'
  await page.locator('#play').click()
  let level = 0
  const scenes = [...SCENES, ...SCENES.slice(0, 2)]
  for (let i = 0; i < 95; i++) {
    // At 120 Hz a flap returns to its initial height in about 630.6 ms.
    const dt = Math.round((i + 1) * 630.6) - Math.round(i * 630.6) + (i === 0 ? 25 : 0)
    await page.clock.fastForward(315)
    await page.clock.fastForward(dt - 315)
    const points = Number(await page.locator('#score').textContent())
    if (points >= level * 5) {
      level++
      const { label } = scenes[level - 1]
      await expect(page.locator('#level')).toHaveText('Nível ' + level)
      const notice = page.locator('#level-up')
      await expect(notice).toBeVisible()
      await expect(notice).toHaveText(`Nível ${level} · ${label}`)
      await expect(page.locator('#level-badge')).toHaveAttribute('title', label)
      await expect(notice).toHaveCSS('animation-name', level === 1 ? 'none' : 'level-highlight')
      await expect(notice).toHaveCSS('opacity', '1')
      if (level === 2) {
        await page.keyboard.press('p')
        await expect(page.locator('#end-level')).toHaveText('2')
        await page.keyboard.press('p')
      }
    }
    if (points >= 40) break
    await page.keyboard.press('Space')
  }
  expect(level).toBe(9)
  const route = scenes.slice(0, -1).flatMap(({ id }, i) => [id, id + '--' + scenes[i + 1].id])
  const backgrounds = await page.evaluate(() => window.backgrounds)
  for (const track of Object.values(backgrounds)) expect(track.slice(0, route.length)).toEqual(route)
  expect(await page.evaluate(() => window.seamErrors)).toEqual([])
  await tick(page, 2000)
  await state(page, 'over')
  await expect(page.locator('#points')).toHaveText('40')
  await expect(page.locator('#end-level')).toHaveText('9')
  if (!process.env.BASE_URL) {
    await expect(page.locator('#save-status')).toContainText('Salvo!')
    await page.locator('#over-ranking').click()
    await expect(page.locator('#standings [aria-current] bdi')).toHaveText(name)
    await page.locator('#close-ranking').click()
    const other = await browser.newPage({ viewport: { width: 375, height: 812 } })
    try {
      await other.goto(page.url())
      await other.locator('#open-ranking').click()
      await expect(other.locator('#standings li').filter({ hasText: name }).first().locator('span:last-child')).toHaveText('40')
      await expect(other.locator('#telegram-name')).toHaveText('dev')
    } finally { await other.close() }
  }
  await page.locator('#again').click()
  await tick(page, 100)
  await state(page, 'playing')
  await expect(page.locator('#score')).toHaveText('0')
  await expect(page.locator('#level')).toHaveText('Nível 1')
  expect(await page.evaluate(() => window.backgrounds.landmark.at(-1))).toBe('rio')
})

test('erros ao carregar e salvar permitem repetir o envio e continuar jogando', async ({ page }) => {
  const sent = []
  let online = false
  await page.route(/\/api\/(?:telegram\/)?scores$/, route => {
    const post = route.request().method() === 'POST'
    if (post) sent.push(route.request().postDataJSON())
    if (!online) return route.abort('failed')
    return route.fulfill({ json: { id: 8, scores: [{ id: 8, name: 'dev', score: 0 }] } })
  })
  await page.locator('#open-ranking').click()
  await expect(page.locator('#ranking-status')).toContainText('Verifique a conexão')
  await page.keyboard.press('m')
  await expect(page.locator('#sound')).toHaveAttribute('aria-pressed', 'true')
  await state(page, 'menu')
  await page.locator('#close-ranking').click()
  await page.locator('#play').click()
  await tick(page, 1750)
  await state(page, 'over')
  await expect(page.locator('#save-status')).toContainText('Sem conexão')
  expect(sent).toHaveLength(1)
  expect(sent[0]).toMatchObject({ score: 0 })
  expect(sent[0]).not.toHaveProperty('name')
  online = true
  await page.locator('#retry').click()
  await expect(page.locator('#save-status')).toContainText('1º lugar')
  expect(sent).toEqual([sent[0], sent[0]])
  await page.locator('#over-ranking').click()
  await expect(page.locator('#standings li')).toHaveCount(1)
  await page.locator('#close-ranking').click()
  await page.keyboard.press('Space')
  await state(page, 'playing')
})

test('o MP3 toca uma vez na queda, é cortado no reinício e respeita o som desligado', async ({ page }) => {
  await page.evaluate(() => {
    window.audioLog = []
    // Both paths use the real browser decoder and playback methods.
    if (window.AudioContext) {
      const decode = AudioContext.prototype.decodeAudioData
      AudioContext.prototype.decodeAudioData = async function (data) {
        const buffer = await decode.call(this, data)
        window.sampleLength = buffer.duration
        return buffer
      }
    }
    const proto = window.AudioContext ? AudioBufferSourceNode.prototype : HTMLMediaElement.prototype
    for (const [method, action] of window.AudioContext
      ? [['start', 'play'], ['stop', 'stop']] : [['play', 'play'], ['pause', 'stop']]) {
      const original = proto[method]
      proto[method] = function (...args) {
        if (this.buffer?.duration > 3 || (this.src?.endsWith('/hello-moto.mp3') && (method === 'play' || !this.paused))) {
          window.audioLog.push(action)
        }
        return original.apply(this, args)
      }
    }
  })
  await page.locator('#play').click()
  await expect.poll(() => page.evaluate(() => !window.AudioContext || window.sampleLength > 3)).toBe(true)
  await tick(page, 1800)
  await state(page, 'over')
  expect(await page.evaluate(() => window.audioLog)).toEqual(['play'])
  await page.locator('#again').click()
  await page.locator('#sound').click()
  await tick(page, 1800)
  await state(page, 'over')
  expect(await page.evaluate(() => window.audioLog)).toEqual(['play', 'stop'])
})

test('ranking vazio, atualização e dez posições em retrato e paisagem', async ({ page }) => {
  const rows = Array.from({ length: 10 }, (_, i) => ({
    id: i + 1, name: 'Piloto ' + (i + 1), score: 100 - i, skin: SKINS[i].id,
  }))
  let scores = []
  await page.route(/\/api\/(?:telegram\/)?scores$/, route => route.fulfill({ json: { scores } }))
  await page.locator('#open-ranking').click()
  await expect(page.locator('#ranking-status')).toContainText('Nenhuma partida')
  scores = rows
  await page.locator('#refresh').click()
  await expect(page.locator('#standings li')).toHaveCount(10)
  await expect(page.locator('#standings img')).toHaveCount(10)
  await expect(page.locator('#standings bdi')).toHaveText(rows.map(row => row.name))
  for (const [width, height] of [[320, 480], [390, 844], [568, 320], [844, 390], [1366, 768]]) {
    await page.setViewportSize({ width, height })
    await tick(page, 120)
    const visible = await page.evaluate(() => {
      const controls = document.querySelectorAll('#close-ranking, #refresh, #standings li, #standings img')
      return [...controls].every(node => {
        const rect = node.getBoundingClientRect()
        return rect.left >= 0 && rect.top >= 0 && rect.right <= innerWidth && rect.bottom <= innerHeight
      })
    })
    expect(visible, width + '×' + height).toBe(true)
  }
  await page.keyboard.press('Escape')
  await expect(page.locator('#ranking')).toBeHidden()
  await state(page, 'menu')
})

test('os sprites têm cantos transparentes e a página usa só arquivos locais', async ({ page }) => {
  const requests = await page.requests()
  expect(requests.some(req => req.url().endsWith('/assets/hugo.webp'))).toBe(true)
  expect(new Set(requests.map(req => new URL(req.url()).origin))).toEqual(new Set([new URL(page.url()).origin]))
  const result = await page.evaluate(() => {
    const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
    ctx.canvas.width = ctx.canvas.height = 200
    const transparent = [...document.querySelectorAll('#skins img')].map(img => {
      ctx.clearRect(0, 0, 200, 200)
      ctx.drawImage(img, 0, 0)
      const alpha = (x, y) => ctx.getImageData(x, y, 1, 1).data[3]
      return img.naturalWidth === 200 && img.naturalHeight === 200 &&
        alpha(0, 0) === 0 && alpha(199, 199) === 0 &&
        alpha(0, 199) === 0 && alpha(199, 0) === 0 && alpha(100, 100) === 255
    })
    return {
      transparent,
      ready: document.fonts.check('24px Jersey'),
      ids: document.querySelectorAll('[id]').length,
      distinct: new Set([...document.querySelectorAll('[id]')].map(el => el.id)).size,
    }
  })
  expect(result.transparent).toEqual(SKINS.map(() => true))
  expect(result.ready).toBe(true)
  expect(result.ids).toBe(result.distinct)
})

test('armazenamento bloqueado permite jogar e manter o recorde durante a visita', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() { throw new DOMException('Storage disabled', 'SecurityError') },
    })
  })
  await page.reload()
  await state(page, 'menu')
  await page.locator('#next').click()
  await page.locator('#sound').click()
  await page.keyboard.press('Space')
  for (const ms of [675, 650]) {
    await tick(page, ms)
    await page.keyboard.press('Space')
  }
  await tick(page, 2150)
  await state(page, 'over')
  await expect(page.locator('#high')).toHaveText('1')
  await page.locator('#home').click()
  await expect(page.locator('#best')).toHaveText('1')
})
