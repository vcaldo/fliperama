import { test, expect } from '@playwright/test'
import { BODY, INSET, JOIN, LAYERS, SCENES } from '../public/js/scenes.js'

test('os WebPs preservam o alfa e os pixels de encaixe nas três camadas de cada emenda', async ({ page }) => {
  await page.goto('/games/hugatto/')
  const problems = await page.evaluate(async ({ ids, layers, body, inset, join }) => {
    const errors = []
    const width = body + 2 * inset
    async function read(file, w, h) {
      const image = new Image()
      image.src = 'assets/scenes/' + file + '.webp'
      await image.decode()
      if (image.naturalWidth !== w || image.naturalHeight !== h) errors.push(file + ' dimensões')
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      const ctx = canvas.getContext('2d')
      ctx.drawImage(image, 0, 0)
      return ctx
    }
    function pixels(ctx, file, key, y, h) {
      const { data } = ctx.getImageData(0, y, ctx.canvas.width, h)
      let opaque = 0
      for (let i = 3; i < data.length; i += 4) {
        if (data[i] === 255) opaque++
        else if (data[i] !== 0) {
          errors.push(file + ' alfa parcial')
          break
        }
      }
      const coverage = opaque / (data.length / 4)
      if (key === 'sky' ? coverage !== 1 : coverage < .05 || coverage > .9) errors.push(file + ' alfa')
      const rgba = new Uint32Array(data.buffer)
      if (key === 'landmark') {
        if (rgba.subarray(0, 48 * ctx.canvas.width).some(Boolean)) errors.push(file + ' topo')
        if (rgba.subarray(-ctx.canvas.width).includes(0)) errors.push(file + ' base')
      }
      return rgba
    }
    const last = layers.at(-1)
    for (const [i, id] of ids.entries()) {
      const next = ids[(i + 1) % ids.length]
      const path = 'joins/' + id + '--' + next
      const atlas = await read(path, join, last.row + last.height)
      for (const { key, row, height } of layers) {
        const panel = async name => {
          const file = (key === 'landmark' ? '' : key + '/') + name
          return pixels(await read(file, width, height), file, key, 0, height)
        }
        const [left, right] = await Promise.all([panel(id), panel(next)])
        const strip = pixels(atlas, path + ' ' + key, key, row, height)
        // The outermost 12 columns are exact copies from the spare margins.
        for (let y = 0; y < height; y++) {
          for (let x = 0; x < 12; x++) {
            if (strip[y * join + x] !== left[y * width + inset + body + x] ||
                strip[(y + 1) * join - 1 - x] !== right[y * width + inset - 1 - x]) {
              errors.push(path + ' ' + key + ' linha ' + y)
              break
            }
          }
        }
      }
    }
    return errors
  }, { ids: SCENES.map(scene => scene.id), layers: LAYERS, body: BODY, inset: INSET, join: JOIN })
  expect(problems).toEqual([])
})

test('antecipa só o próximo trecho e continua o voo com atraso, erro de decodificação e emenda ausente', async ({ page }) => {
  const time = new Date('2026-03-01T10:00:00Z')
  await page.clock.install({ time })
  await page.clock.pauseAt(new Date(time.getTime() + 1000))
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  // WebKit can retry a corrupt preload when its Image is created.
  const requests = new Set()
  let release
  const delayed = new Promise(resolve => { release = resolve })
  await page.route(/\/assets\/scenes\/.*\.webp$/, async route => {
    const file = route.request().url().split('/scenes/')[1]
    requests.add(file)
    if (file === 'rio.webp') await delayed
    if (file === 'sky/rio.webp') return route.fulfill({ contentType: 'image/webp', body: 'invalid' })
    if (file === 'near/unb.webp' || file === 'joins/rio--unb.webp') return route.abort()
    await route.continue()
  })
  await page.addInitScript(() => {
    Math.random = () => 0
    window.painted = []
    const draw = CanvasRenderingContext2D.prototype.drawImage
    CanvasRenderingContext2D.prototype.drawImage = function (image, ...args) {
      if (this.canvas.id === 'game' && /\/(scenes\/.*\.webp|rio\.png)$/.test(image.src)) {
        window.painted.push([image.src.split('/assets/')[1], args[0], args[2]])
      }
      return draw.call(this, image, ...args)
    }
  })
  await page.goto('/games/hugatto/', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('#app')).toHaveAttribute('data-screen', 'menu')
  const seen = async () => {
    await page.clock.fastForward(50)
    return page.evaluate(() => [...new Set(window.painted.map(([file]) => file))].sort())
  }
  await expect.poll(seen).toEqual(['rio.png', 'scenes/near/rio.webp'])
  const sky = await page.locator('#game').evaluate(canvas => [...canvas.getContext('2d').getImageData(0, 0, 1, 1).data])
  expect(sky[2]).toBeGreaterThan(220)
  const files = id => [id + '.webp', 'sky/' + id + '.webp', 'near/' + id + '.webp']
  const first = [...files('rio'), ...files('unb'), 'joins/rio--unb.webp']
  await expect.poll(() => [...requests].sort()).toEqual(first.sort())

  await page.evaluate(() => { Math.random = () => .5 })
  await page.locator('#play').click()
  await page.locator('#pause').click()
  await page.evaluate(() => { window.painted = [] })
  release()
  await expect.poll(seen).toContain('scenes/rio.webp')
  await page.keyboard.press('p')
  for (let i = 0; i < 15; i++) {
    await page.clock.fastForward(315)
    await page.clock.fastForward(316)
    await page.keyboard.press('Space')
  }
  await expect(page.locator('#app')).toHaveAttribute('data-screen', 'playing')
  await expect(page.locator('#level-badge')).toHaveAttribute('title', 'UnB')
  const paints = await page.evaluate(() => window.painted)
  expect(paints).toContainEqual(['scenes/rio.webp', INSET + BODY, INSET])
  expect(paints).toContainEqual(['scenes/unb.webp', 0, INSET])
  expect(paints).toContainEqual(['scenes/sky/unb.webp', INSET, BODY])
  expect(paints).toContainEqual(['scenes/unb.webp', INSET, BODY])
  expect(paints.map(([file]) => file)).not.toContain('scenes/near/unb.webp')
  await expect.poll(() => [...requests].sort()).toEqual([...first, ...files('itau'), 'joins/unb--itau.webp'].sort())
  expect(errors).toEqual([])
})
