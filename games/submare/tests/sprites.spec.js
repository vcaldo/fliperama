import { fileURLToPath } from 'node:url'
import { test, expect } from '@playwright/test'
import { mount } from './fixture.js'

const sheets = [
  { name: 'submarino', columns: 4, count: 12 },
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
    const matches = await page.evaluate(async ({ file, columns, count, diver }) => {
      const { sprites } = await import('./js/sprites.js')
      const art = sprites()
      const frames = diver === undefined ? art.sub : art.divers[diver]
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
