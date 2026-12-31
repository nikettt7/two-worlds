// Tiny static server: node tools/serve.mjs [port]
import http from 'node:http'; import { readFile } from 'node:fs/promises'; import { extname, join, normalize } from 'node:path'; import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('..', import.meta.url)), port = +process.argv[2] || 5178;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.txt': 'text/plain' };
http.createServer(async (q, r) => {
  try {
    let p = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (p.endsWith('/') || p.endsWith('\\')) p += 'index.html';
    if (p.includes('..')) throw 0;
    const b = await readFile(join(root, p));
    r.writeHead(200, { 'content-type': (types[extname(p)] || 'application/octet-stream') + '; charset=utf-8', 'cache-control': 'no-store' }); r.end(b);
  } catch { r.writeHead(404); r.end('not found'); }
}).listen(port, '127.0.0.1', () => console.log(`Two Sides: http://localhost:${port}`));
