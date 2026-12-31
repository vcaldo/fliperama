import { writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { fixture } from '../tests/fixture.js'
import { prepare } from '../tests/play.js'

const app = await fixture({ dev: true })
let browser
try {
  browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } })
  await prepare(page)
  await page.goto(app.url)
  await page.waitForSelector('#start:enabled')
  await page.evaluate(() => document.fonts.ready)
  await page.clock.fastForward(2240)
  const files = await page.evaluate(async () => {
    const { sprites } = await import('./js/sprites.js')
    const { landscape } = await import('./js/bay.js')
    const art = sprites()
    for (const el of document.querySelectorAll('.top, .actions')) el.hidden = true
    // Freeze the title and use the space beneath it for the three swimmers.
    const cover = document.querySelector('#scene').getContext('2d')
    cover.setTransform(1, 0, 0, 1, 0, 0)
    cover.imageSmoothingEnabled = false
    art.divers.forEach((frames, i) => {
      cover.drawImage(frames[3 + i * 6], 119 + 116 * i, 191 + (i % 2) * 24, 132, 132)
    })
    const background = landscape(1, 0).draw(1)
    function emblem(size) {
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = size
      const g = canvas.getContext('2d')
      g.imageSmoothingEnabled = false
      g.drawImage(background, 0, 0, size, size)
      g.translate(size / 2, size / 2)
      const unit = size === 96 ? 1.5 : 17
      g.drawImage(art.sub[3], -28 * unit, -16 * unit, 56 * unit, 32 * unit)
      return canvas.toDataURL().split(',')[1]
    }
    return { 'avatar.png': emblem(1024), '../public/assets/icone.png': emblem(96) }
  })
  for (const [file, data] of Object.entries(files)) {
    await writeFile(new URL(file, import.meta.url), data, 'base64')
  }
  await page.screenshot({ path: fileURLToPath(new URL('capa.png', import.meta.url)) })
} finally {
  await browser?.close()
  await app.close()
}
