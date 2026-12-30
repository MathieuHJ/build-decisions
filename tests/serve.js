import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'

const root = new URL('../demo/', import.meta.url)
const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.txt': 'text/plain; charset=utf-8',
}

async function serve(request, response) {
  try {
    const { pathname } = new URL(request.url, 'http://localhost')
    const file = new URL('.' + pathname + (pathname.endsWith('/') ? 'index.html' : ''), root)
    const type = types[extname(file.pathname)]
    if (!file.href.startsWith(root.href) || !type) throw new Error('Unknown file')
    const data = await readFile(file)
    response.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' })
    response.end(data)
  } catch {
    response.writeHead(404).end('Not found')
  }
}

export function preview(port = 0) {
  return new Promise((resolve, reject) => {
    const server = createServer(serve)
    server.once('error', reject)
    server.listen(port, '127.0.0.1', () => {
      resolve({ server, url: `http://127.0.0.1:${server.address().port}/` })
    })
  })
}

if (import.meta.main) {
  const { url } = await preview(Number(process.env.PORT || 8000))
  console.log('Preview at ' + url)
}
