import { chromium, firefox, webkit } from 'playwright'

export const servidor = 'http://127.0.0.1:4176/'
export const registrar = process.argv.includes('--registrar')
export const navegadores = [
  ['Chromium', chromium], ['Firefox', firefox], ['WebKit', webkit],
]
if (process.argv.includes('--windows'))
  navegadores.unshift(['Edge', chromium, 'msedge'], ['Chrome', chromium, 'chrome'])
