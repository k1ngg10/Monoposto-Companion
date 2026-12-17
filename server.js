// Loopback-only development server. Serve just the static client, never the
// project root, save exports, configuration, or dependencies.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';

const types = {
  '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html',
  '.svg': 'image/svg+xml', '.avif': 'image/avif', '.png': 'image/png', '.webp': 'image/webp',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.woff2': 'font/woff2', '.ttf': 'font/ttf'
};
const publicFile = /^(?:index\.html|main\.js|(?:views|engine|data)\/[\w-]+\.js|css\/[\w-]+\.css|assets\/(?:[\w-]+\/)*[\w-]+\.(?:svg|png|avif|webp|jpe?g|woff2|ttf))$/;

createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Cache-Control', 'no-store');
  if (!['GET', 'HEAD'].includes(req.method)) return res.writeHead(405).end();
  const path = req.url.split('?')[0];
  const file = path === '/' ? 'index.html' : path.slice(1);
  if (!path.startsWith('/') || !publicFile.test(file)) return res.writeHead(404).end();
  try {
    const bytes = await readFile(new URL(file, import.meta.url));
    res.writeHead(200, { 'Content-Type': types[extname(file)] });
    res.end(bytes);
  } catch {
    res.writeHead(404).end();
  }
}).listen(3000, '127.0.0.1', () => console.log('Server listening on http://127.0.0.1:3000'));
