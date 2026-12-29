import { readFile, stat } from 'node:fs/promises'
import path from 'node:path'

const mime = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.mp3': 'audio/mpeg',
}

// One range per request. Anything else gets the whole file, as HTTP allows.
function byteRange(header, size) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header || '')
  if (!match || (!match[1] && !match[2])) return null
  const [first, last] = [match[1], match[2]].map(value => value && Number(value))
  if (first === '') return { start: last ? Math.max(0, size - last) : size, end: size - 1 }
  if (last !== '' && last < first) return null
  return { start: first, end: last === '' ? size - 1 : Math.min(last, size - 1) }
}

export async function serveFile(req, res, root, filename, { noStore = false } = {}) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' }).end()
    return
  }
  const type = mime[path.extname(filename)]
  if (!type || !/^\/(?:[\w-]+\/)*[\w-]+\.[\w]+$/.test(filename)) {
    res.writeHead(404).end()
    return
  }
  try {
    const file = path.join(root, filename)
    const { size, mtimeMs } = await stat(file)
    const tag = `W/"${size}-${mtimeMs}"`
    res.setHeader('Cache-Control', noStore ? 'no-store' : 'no-cache')
    if (!noStore) res.setHeader('ETag', tag)
    if (!noStore && req.headers['if-none-match'] === tag) {
      res.writeHead(304).end()
      return
    }
    // WebKit only plays media from servers that answer byte ranges.
    res.setHeader('Accept-Ranges', 'bytes')
    const range = req.method === 'GET' && !req.headers['if-range'] && byteRange(req.headers.range, size)
    if (range) {
      const { start, end } = range
      if (start > end) {
        res.writeHead(416, { 'Content-Range': `bytes */${size}` }).end()
        return
      }
      const part = (await readFile(file)).subarray(start, end + 1)
      res.writeHead(206, {
        'Content-Type': type, 'Content-Length': part.length, 'Content-Range': `bytes ${start}-${end}/${size}`,
      })
      res.end(part)
      return
    }
    const content = req.method === 'HEAD' ? undefined : await readFile(file)
    res.writeHead(200, { 'Content-Type': type, 'Content-Length': content?.length ?? size })
    res.end(content)
  } catch {
    res.writeHead(404).end()
  }
}
