// Somente as rotas da prévia do Fafaz, em loopback. Node.js 20+.
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'

const host = '127.0.0.1', porta = 4176
const base = '/fafaz-sprites-v2/'
const inicio = base + 'preview/index.html'
const pasta = new URL('../../', import.meta.url)
const tipos = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.png': 'image/png', '.gif': 'image/gif', '.zip': 'application/zip' }
function rota(path) {
  if (/^\/fafaz-assets\/0[0-6]-idle-0[12]\.png$/.test(path)) return new URL('..' + path, pasta)
  if (path === '/percurso' || path === '/percurso/') return new URL('percurso.html', import.meta.url)
  if (/^\/percurso\/(?:percurso\.js|percurso\.css)$/.test(path)) return new URL(path.slice(10), import.meta.url)
  if (!path.startsWith(base)) return
  const rel = path.slice(base.length)
  if (/^preview\/[a-z0-9-]+\.(?:png|gif|js|css|html)$/.test(rel) ||
      /^(?:frames|nativos|sheets|pecas)\/[a-z0-9]+\/[a-z0-9-]+\.png$/.test(rel) ||
      rel === 'manifesto.json' || rel === 'fafaz-v2.zip') return new URL(rel, pasta)
}
createServer(async (req, res) => {
  function responder(codigo, texto = '') { res.writeHead(codigo); res.end(texto) }
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
  if (![host + ':' + porta, 'localhost:' + porta].includes(req.headers.host)) return responder(403)
  if (!['GET','HEAD'].includes(req.method)) return responder(405)
  const path = req.url.split('?')[0]
  if (['/', base, base + 'preview', base + 'preview/'].includes(path)) {
    res.setHeader('Location', inicio)
    return responder(302)
  }
  if (path === '/favicon.ico') return responder(204)
  const alvo = rota(path)
  if (!alvo) return responder(404)
  try {
    const bytes = await readFile(alvo)
    res.setHeader('Content-Type', tipos[extname(alvo.pathname)])
    res.setHeader('Content-Length', bytes.length)
    res.end(req.method === 'HEAD' ? undefined : bytes)
  } catch { responder(404) }
}).listen(porta, host, () => console.log('http://' + host + ':' + porta + inicio))
