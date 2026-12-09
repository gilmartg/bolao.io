import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const port = Number(process.env.PORT || 8765);
const tipos = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

http.createServer((req, res) => {
  const caminho = decodeURIComponent((req.url || '/').split('?')[0]);
  if (caminho === '/favicon.ico') {
    res.writeHead(204);
    return res.end();
  }
  let arquivo = path.join(root, caminho);
  if (caminho.endsWith('/')) arquivo = path.join(arquivo, 'index.html');
  const rel = path.relative(root, arquivo);
  if (rel.startsWith('..') || path.isAbsolute(rel)) {
    res.writeHead(403);
    return res.end('forbidden');
  }
  fs.readFile(arquivo, (erro, dados) => {
    if (erro) {
      res.writeHead(404);
      return res.end('not found');
    }
    res.writeHead(200, {
      'Content-Type': tipos[path.extname(arquivo).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-store',
    });
    res.end(dados);
  });
}).listen(port, '127.0.0.1', () => {
  console.log(`servindo ${root} em http://127.0.0.1:${port}`);
});
