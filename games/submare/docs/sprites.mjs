import { writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { fixture } from '../tests/fixture.js'

const app = await fixture({ dev: true })
let browser
try {
  browser = await chromium.launch()
  const page = await browser.newPage()
  await page.goto(app.url)
  const images = await page.evaluate(async () => {
    const { sprites } = await import('./js/sprites.js')
    const { sub } = sprites()
    const { width, height } = sub[0]
    function png(frames, columns, w, h) {
      const canvas = document.createElement('canvas')
      canvas.width = w * columns
      canvas.height = h * Math.ceil(frames.length / columns)
      const g = canvas.getContext('2d')
      g.imageSmoothingEnabled = false
      frames.forEach((frame, i) => g.drawImage(frame, i % columns * w, Math.floor(i / columns) * h, w, h))
      return canvas.toDataURL().split(',')[1]
    }
    return {
      'submarino.png': png([sub[3]], 1, 56 * 8, 32 * 8),
      'submarino-quadros.png': png(sub, 4, width, height),
    }
  })
  for (const [file, data] of Object.entries(images)) {
    await writeFile(new URL(file, import.meta.url), data, 'base64')
  }
} finally {
  await browser?.close()
  await app.close()
}
