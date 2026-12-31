import { fileURLToPath } from 'node:url'
import { test, expect } from '@playwright/test'
import { mount } from './fixture.js'

test('os 12 quadros do submarino reproduzem o casco e a animação da hélice', async ({ page }) => {
  const path = fileURLToPath(new URL('../docs/submarino-quadros.png', import.meta.url))
  await page.route('**/submarino-quadros.png', route => route.fulfill({ path }))
  await page.goto(mount)
  const matches = await page.evaluate(async () => {
    const { sprites } = await import('./js/sprites.js')
    const image = new Image()
    image.src = 'submarino-quadros.png'
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = image.width
    canvas.height = image.height
    const g = canvas.getContext('2d')
    g.drawImage(image, 0, 0)
    const w = image.width / 4, h = image.height / 3
    return sprites().sub.map((frame, i) => {
      const expected = g.getImageData(i % 4 * w, Math.floor(i / 4) * h, w, h).data
      const pixels = frame.getContext('2d').getImageData(0, 0, w, h).data
      return frame.width === w && frame.height === h && pixels.every((v, j) => v === expected[j])
    })
  })
  expect(matches).toEqual(Array(12).fill(true))
})
