import { fileURLToPath } from 'node:url'
import { test, expect } from '@playwright/test'
import { mount } from './fixture.js'

const sheets = [
  { name: 'submarino', columns: 4, count: 12, sprite: 'sub' },
  { name: 'navio', columns: 4, count: 12, sprite: 'boat' },
  { name: 'tubarao', columns: 5, count: 20, sprite: 'shark' },
  { name: 'submarino-inimigo', columns: 4, count: 12, sprite: 'hunter' },
  { name: 'malasia', columns: 5, count: 20, diver: 0 },
  { name: 'china', columns: 5, count: 20, diver: 1 },
  { name: 'japao', columns: 5, count: 20, diver: 2 },
]

for (const sheet of sheets) {
  test(sheet.name + ' reproduz todos os quadros do PNG de referência', async ({ page }) => {
    const file = sheet.name + '-quadros.png'
    const path = fileURLToPath(new URL('../docs/' + file, import.meta.url))
    await page.route('**/' + file, route => route.fulfill({ path }))
    await page.goto(mount)
    const matches = await page.evaluate(async ({ file, columns, count, diver, sprite }) => {
      const { sprites } = await import('./js/sprites.js')
      const art = sprites()
      const frames = sprite ? art[sprite] || art.enemies(0)[sprite] : art.divers[diver]
      const image = new Image()
      image.src = file
      await image.decode()
      const canvas = document.createElement('canvas')
      canvas.width = image.width
      canvas.height = image.height
      const g = canvas.getContext('2d')
      g.drawImage(image, 0, 0)
      const w = image.width / columns, h = image.height / (count / columns)
      return frames.map((frame, i) => {
        const expected = g.getImageData(i % columns * w, Math.floor(i / columns) * h, w, h).data
        const pixels = frame.getContext('2d').getImageData(0, 0, w, h).data
        return frame.width === w && frame.height === h && pixels.every((v, j) => v === expected[j])
      })
    }, { file, ...sheet })
    expect(matches).toEqual(Array(sheet.count).fill(true))
  })
}

test('o casco armado e o tubarão têm cores distintas nos oito níveis e no reinício do ciclo', async ({ page }) => {
  await page.goto(mount)
  const levels = await page.evaluate(async () => {
    const { sprites } = await import('./js/sprites.js')
    const { enemies } = sprites()
    function color(frame, x, y) {
      const [r, g, b] = frame.getContext('2d').getImageData(x * 3, y * 3, 1, 1).data
      return (r << 16) | (g << 8) | b
    }
    return Array.from({ length: 9 }, (_, level) => {
      const { shark, hunter } = enemies(level)
      return {
        shark: color(shark[0], 38, 12),
        hunter: color(hunter[0], 40, 18),
        hunterFrames: new Set(hunter.map(frame => frame.toDataURL())).size,
        sharkFrames: new Set(shark.map(frame => frame.toDataURL())).size,
      }
    })
  })
  const sharks = [0x5adc9d, 0xfee678, 0xff84c7, 0xff8b67, 0x48c88b, 0xfee678, 0x5adc9d, 0xff8b67]
  const hulls = [0xc598ff, 0x78bfff, 0x52edff, 0x9eacff, 0xe596ff, 0x78bfff, 0xc598ff, 0x9eacff]
  for (const [i, level] of levels.entries()) {
    expect(level.shark).toBe(sharks[i % sharks.length])
    expect(level.hunter).toBe(hulls[i % hulls.length])
    expect(sharks).not.toContain(level.hunter)
    expect(level.hunterFrames).toBe(12)
    expect(level.sharkFrames).toBe(20)
  }
})

test('o radar do navio gira em 12 quadros sem deslocar o casco na superfície', async ({ page }) => {
  await page.goto(mount)
  const result = await page.evaluate(async () => {
    const { sprites } = await import('./js/sprites.js')
    const { boat } = sprites()
    const radars = new Set()
    const reference = boat[0].getContext('2d').getImageData(0, 8 * 3, boat[0].width, boat[0].height - 8 * 3)
    for (const frame of boat) {
      const g = frame.getContext('2d')
      // The beacon, rotating antenna and their outline occupy the top eight rows.
      const radar = g.getImageData(0, 0, frame.width, 8 * 3)
      const hull = g.getImageData(0, 8 * 3, frame.width, frame.height - 8 * 3)
      radars.add(radar.data.join(','))
      if (!hull.data.every((byte, i) => byte === reference.data[i])) return false
    }
    return { frames: boat.length, radars: radars.size }
  })
  expect(result).toEqual({ frames: 12, radars: 12 })
})
