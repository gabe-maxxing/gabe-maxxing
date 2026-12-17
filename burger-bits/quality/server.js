const fs = require('node:fs');
const { gzipSync } = require('node:zlib');
const { createHash } = require('node:crypto');
const http = require('node:http');
const path = require('node:path');

const parent = path.resolve(__dirname, '..');
const root = process.env.BURGER_BITS_DIR ? path.resolve(process.env.BURGER_BITS_DIR)
  : fs.existsSync(path.join(parent, 'index.html')) ? parent : path.join(parent, 'BurgerBits');
const port = Number(process.env.BURGER_BITS_PORT || 4173);
const origin = 'http://127.0.0.1:' + port;
const files = new Map([
  ['/', 'index.html'], ['/index.html', 'index.html'], ['/screen.html', 'screen.html'],
  ['/atlas.html', 'atlas.html'], ['/genghis.html', 'genghis.html'],
  ['/pong.txt', 'pong.txt'], ['/round.txt', 'round.txt'], ['/share.png', 'share.png'],
  ['/robots.txt', 'robots.txt'], ['/recipes.json', 'recipes.json']
]);
const types = { '.html': 'text/html', '.txt': 'text/plain', '.json': 'application/json', '.png': 'image/png' };

if (require.main === module) {
  for (const name of ['index.html', 'screen.html']) fs.accessSync(path.join(root, name));
  http.createServer((req, res) => {
    if (!['GET', 'HEAD'].includes(req.method)) {
      return res.writeHead(405, {Allow: 'GET, HEAD'}).end();
    }
    const file = files.get(req.url.split('?')[0]);
    if (!file) return res.writeHead(404).end();
    fs.readFile(path.join(root, file), (error, bytes) => {
      if (error) return res.writeHead(404).end();
      const type = types[path.extname(file)];
      const gzip = !file.endsWith('.png') && /\bgzip\b/.test(req.headers['accept-encoding'] || '');
      if (gzip) bytes = gzipSync(bytes);
      const etag = '"' + createHash('sha256').update(bytes).digest('hex') + '"';
      const cache = {ETag:etag, Vary:'Accept-Encoding', 'Cache-Control':'public, max-age=0, must-revalidate'};
      if (req.headers['if-none-match'] === etag) return res.writeHead(304,cache).end();
      res.writeHead(200, {
        ...cache, ...(gzip?{'Content-Encoding':'gzip'}:{}),
        'Content-Type': type + (type === 'image/png' ? '' : '; charset=utf-8'),
        'Content-Length': bytes.length,
        'X-Content-Type-Options':'nosniff'
      });
      res.end(req.method === 'HEAD' ? undefined : bytes);
    });
  }).listen(port, '127.0.0.1', () => console.log('Burger Bits at ' + origin));
}

module.exports = { origin, root };
