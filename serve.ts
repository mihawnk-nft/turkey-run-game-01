// A tiny static server for play-testing Gobble Dash locally (Node 22, standard library
// only): it serves game/ at http://localhost:8080, nothing else, no network.
//
//   node serve.ts
//   open http://localhost:8080/?shot=play&seed=1 for a staged screenshot scene.

import { createReadStream } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const root = join(here, 'game');
const port = Number.parseInt(process.env.PORT ?? '8080', 10);

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
};

createServer((request, response) => {
  const path = decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname);
  const file = join(root, path === '/' ? 'index.html' : path);
  if (!file.startsWith(root)) {
    response.writeHead(403);
    response.end('Forbidden');
    return;
  }
  response.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' });
  // The 200 header goes out before the stream can fail (e.g. /favicon.ico):
  // a second writeHead then throws and kills the server, so guard it.
  createReadStream(file).on('error', () => {
    if (!response.headersSent) response.writeHead(404);
    response.end('Not found');
  }).pipe(response);
}).listen(port, () => {
  console.log(`Gobble Dash at http://localhost:${port}/`);
});
