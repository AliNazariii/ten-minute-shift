import { createServer } from 'node:http'
import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { dirname, extname, resolve, sep } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' }
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../dist')

export async function serve(port = 0) {
  const server = createServer(async (request, response) => {
    try {
      const url = new URL(request.url, 'http://127.0.0.1')
      const path = decodeURIComponent(url.pathname).replace(/^\/ten-minute-shift(?=\/)/, '')
      const file = resolve(root, '.' + (path.endsWith('/') ? path + 'index.html' : path))
      if (!file.startsWith(root + sep)) throw new Error('Outside static root')
      const info = await stat(file)
      if (!info.isFile()) throw new Error('Not a file')
      response.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream', 'Content-Length': info.size })
      createReadStream(file).pipe(response)
    } catch {
      response.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found')
    }
  })
  await new Promise((resolveStarted, reject) => {
    server.once('error', reject)
    server.listen(port, '127.0.0.1', resolveStarted)
  })
  return { server, url: `http://127.0.0.1:${server.address().port}` }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const { url } = await serve(Number(process.env.PORT ?? 4173))
  process.stdout.write(url + '\n')
}
