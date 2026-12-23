// Local server with a throwaway in-memory database.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { handle } from '../src/server.js';

const pg = new PGlite();
const env = { ...process.env, db: async (sql, params) => (await pg.query(sql, params)).rows };
const pub = new URL('../public/', import.meta.url);
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', woff2: 'font/woff2', txt: 'text/plain' };

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname.startsWith('/api/')) {
    const r = await handle(new Request(url, { method: req.method, headers: req.headers, body: req.method === 'GET' ? undefined : req, duplex: 'half' }), env);
    res.writeHead(r.status, Object.fromEntries(r.headers)).end(await r.text());
    return;
  }
  const moved = { '/': '/friends', '/host': '/isa' }[url.pathname]; // as in vercel.json
  if (moved) { res.writeHead(307, { location: moved }).end(); return; }
  const name = url.pathname.slice(1) + (url.pathname.includes('.') ? '' : '.html');
  try {
    if (!/^([\w-]+\/)?[\w-]+\.\w+$/.test(name)) throw new Error('not found');
    const file = await readFile(new URL(name, pub));
    res.writeHead(200, { 'content-type': TYPES[name.split('.').pop()] || 'application/octet-stream' }).end(file);
  } catch { res.writeHead(404).end('Not found'); }
}).listen(process.env.PORT || 3000, () => console.log(`http://localhost:${process.env.PORT || 3000}`));
