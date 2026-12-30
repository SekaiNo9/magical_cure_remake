import { createServer } from 'node:http'
import { stat } from 'node:fs/promises'
import { createReadStream } from 'node:fs'
import { extname } from 'node:path'

const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gz': 'application/octet-stream',
  '.mp3': 'audio/mpeg',
  '.mp4': 'video/mp4',
  '.json': 'application/json',
  '.txt': 'text/plain',
}
const base = new URL(
  process.argv.includes('--web')
    ? './dist/web/'
    : process.argv.includes('--with-media')
      ? './dist/full/'
      : './dist/local/',
  import.meta.url,
)
const port = Number(process.env.CURE_PORT || 3939)
createServer(async (req, res) => {
  const path = req.url.split('?')[0]
  if (
    !/^\/(?:packs\/(?:audio\/)?)?[\w.-]*$/.test(path) ||
    path.includes('..') ||
    !['GET', 'HEAD'].includes(req.method)
  ) {
    res.writeHead(404).end()
    return
  }
  const file = new URL(path === '/' ? 'index.html' : path.slice(1), base)
  const info = await stat(file).catch(() => null)
  if (!info?.isFile()) {
    res.writeHead(404).end()
    return
  }
  const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range)
  const start = range ? Number(range[1]) : 0
  const end = Math.min(info.size - 1, range?.[2] ? Number(range[2]) : info.size - 1)
  if (start > end) {
    res.writeHead(416).end()
    return
  }
  if (range) res.setHeader('Content-Range', 'bytes ' + start + '-' + end + '/' + info.size)
  res.writeHead(range ? 206 : 200, {
    'Content-Length': end - start + 1,
    'Content-Type': types[extname(file.pathname)] || 'application/octet-stream',
    'Cache-Control': 'no-cache',
    'Accept-Ranges': 'bytes',
    'Access-Control-Allow-Origin': '*',
  })
  if (req.method === 'HEAD') {
    res.end()
    return
  }
  const stream = createReadStream(file, { start, end })
  stream.on('error', () => res.destroy()).pipe(res)
  res.on('close', () => stream.destroy())
}).listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port + '/'))
