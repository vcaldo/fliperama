import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { fixture } from '../tests/fixture.js'

const cwd = fileURLToPath(new URL('.', import.meta.url))
const assets = '../public/assets/'
function convert(name, output, ...options) {
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', 'matrizes/' + name + '.png',
    ...options, '-frames:v', '1', output], { cwd, stdio: 'inherit' })
}

for (const name of ['abertura', 'classica', 'vertical', 'tablet', 'recife']) {
  convert(name, assets + name + '.webp', '-c:v', 'libwebp', '-quality', '94', '-compression_level', '6')
}
convert('logo', assets + 'logo.png', '-vf', 'scale=1280:-1:flags=lanczos,setsar=1,format=rgba')
const emblem = 'crop=920:920:697:0,scale='
convert('abertura', assets + 'icone.png', '-vf', emblem + '96:96:flags=lanczos,setsar=1')
convert('abertura', 'avatar.png', '-vf', emblem + '1024:1024:flags=lanczos,setsar=1')

// Use the same logo, subtitle and typeface as the actual title screen.
const app = await fixture({ dev: true })
let browser
try {
  browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 640, height: 360 }, reducedMotion: 'reduce' })
  await page.goto(app.url)
  await page.waitForSelector('#start:enabled')
  await page.evaluate(async () => {
    for (const el of document.querySelectorAll('.top, .actions')) el.hidden = true
    const menu = document.querySelector('.menu')
    menu.style.width = '41%'
    menu.style.padding = '0'
    await document.fonts.ready
  })
  await page.screenshot({ path: fileURLToPath(new URL('capa.png', import.meta.url)) })
} finally {
  await browser?.close()
  await app.close()
}
