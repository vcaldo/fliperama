import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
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
    const { sub, divers, enemies, boat } = sprites()
    function png(frames, columns, w = frames[0].width, h = frames[0].height) {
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
      'submarino-quadros.png': png(sub, 4),
      'malasia-quadros.png': png(divers[0], 5),
      'china-quadros.png': png(divers[1], 5),
      'japao-quadros.png': png(divers[2], 5),
      'navio-quadros.png': png(boat, 4),
      'tubarao-quadros.png': png(enemies(0).shark, 5),
      'submarino-inimigo-quadros.png': png(enemies(0).hunter, 4),
    }
  })
  for (const [file, data] of Object.entries(images)) {
    await writeFile(new URL(file, import.meta.url), data, 'base64')
  }
  const output = fileURLToPath(new URL('.', import.meta.url))
  const names = ['submarino', 'malasia', 'china', 'japao', 'navio', 'tubarao', 'submarino-inimigo']
  for (const [index, name] of names.entries()) {
    const frames = await page.evaluate(async index => {
      const { sprites } = await import('./js/sprites.js')
      const { sub, divers, enemies, boat } = sprites()
      const canvas = document.createElement('canvas')
      const cycle = index === 6
      const w = canvas.width = cycle ? 640 : index === 4 ? 480 : 320
      const h = canvas.height = cycle ? 224 : 192
      const g = canvas.getContext('2d')
      g.imageSmoothingEnabled = false
      await document.fonts.ready
      // Centre the whole swim cycle, including the flag above the shoulders.
      // Moving the anchor on every cel would make the swimmer bob in the GIF.
      function swimmerY(frames) {
        let top = Infinity, bottom = 0
        for (const frame of frames) {
          const { width, height } = frame
          const { data } = frame.getContext('2d').getImageData(0, 0, width, height)
          for (let i = 3; i < data.length; i += 4) {
            if (!data[i]) continue
            const row = Math.floor(i / (4 * width))
            top = Math.min(row, top)
            bottom = Math.max(row + 1, bottom)
          }
        }
        if ((bottom - top) * 4 / 3 > h - 16) throw new Error('Sem margem para a bandeira ou as nadadeiras')
        return Math.round(h / 2 + (frames[0].height - top - bottom) * 2 / 3)
      }
      const swimmer = divers[index - 1]
      const y = swimmer ? swimmerY(swimmer) : h / 2 + (index === 4 ? 0 : 6)
      const background = g.createLinearGradient(0, 0, 0, h)
      background.addColorStop(0, index === 4 ? '#fb907c' : '#116e98')
      background.addColorStop(1, index === 4 ? '#ffc482' : '#0c1a47')
      return Array.from({ length: cycle ? 200 : 50 }, (_, i) => {
        const level = Math.floor(i / 25)
        const { hunter, shark } = enemies(cycle ? level : 0)
        g.fillStyle = background
        g.fillRect(0, 0, w, h)
        function stamp(frames, x, y, turns) {
          const cel = frames[Math.floor(i * turns * frames.length / 50) % frames.length]
          const width = cel.width * 4 / 3, height = cel.height * 4 / 3
          g.drawImage(cel, x - width / 2, y - height / 2, width, height)
        }
        if (cycle) {
          g.font = '32px Jersey'
          g.fillStyle = '#fff2a1'
          g.textAlign = 'center'
          g.fillText('Nível ' + (level + 1), w / 2, 36)
          stamp(hunter, w / 4, 122, 7)
          stamp(shark, w * .75, 122, 3)
        } else {
          if (index === 4) {
            g.fillStyle = '#0c90a7'
            g.fillRect(0, h - 15, w, 15)
          }
          stamp([sub, ...divers, boat, shark][index], w / 2, y, [7, 3, 3, 3, 4, 3][index])
        }
        return canvas.toDataURL().split(',')[1]
      })
    }, index)
    execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-framerate', '25', '-f', 'image2pipe',
      '-i', 'pipe:0', '-filter_complex', 'split[a][b];[a]palettegen[p];[b][p]paletteuse=dither=none',
      '-loop', '0', name + '.gif'], {
      cwd: output, input: Buffer.concat(frames.map(data => Buffer.from(data, 'base64'))),
    })
  }
} finally {
  await browser?.close()
  await app.close()
}
