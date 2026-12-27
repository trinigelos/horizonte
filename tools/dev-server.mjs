/* Servidor local: `npm start` y abrir http://localhost:4173
   Incluye una imitación mínima de la API de GitHub (en memoria) para probar sin token real:
   sirve cualquier token, salvo "malo" (inválido) y "lectura" (sin permiso de escritura). */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url)), port = Number(process.env.PORT) || 4173;
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
const gh = { branch: false, files: {} };

async function mock(req, path) {
  const token = (req.headers.authorization || '').replace('Bearer ', '');
  let body = ''; for await (const c of req) body += c;
  const readOnly = token === 'lectura' && req.method !== 'GET';
  if (token === 'malo') return [401, {}];
  if (readOnly) return [403, {}];
  if (/\/contents\//.test(path)) {
    const name = path.split('/contents/')[1], f = gh.files[name];
    if (!name) return gh.branch ? [200, Object.entries(gh.files).map(([name, f]) => ({ name, sha: f.sha }))] : [404, {}];
    if (req.method === 'GET') return f ? [200, { sha: f.sha, encoding: 'base64', content: f.content }] : [404, {}];
    const b = JSON.parse(body);
    if (req.method === 'DELETE') { delete gh.files[name]; return [200, {}]; }
    if (!gh.branch) return [404, {}];
    if (f && !b.sha) return [422, {}];
    if (f && b.sha !== f.sha) return [409, {}];
    const sha = createHash('sha1').update(b.content).digest('hex');
    gh.files[name] = { content: b.content, sha };
    return [200, { content: { sha } }];
  }
  if (path.endsWith('/git/ref/heads/datos')) return gh.branch ? [200, { object: { sha: 'x' } }] : [404, {}];
  if (path.includes('/git/ref/heads/')) return [200, { object: { sha: 'x' } }];
  if (path.endsWith('/git/refs')) { gh.branch = true; return [201, {}]; }
  return [200, { default_branch: 'main' }];
}

createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (path.startsWith('/mock-github')) {
    const [status, json] = await mock(req, path);
    return res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(json));
  }
  const file = normalize(join(root, path === '/' ? 'index.html' : path));
  if (!file.startsWith(normalize(root)) || file.includes(sep + '.git')) return res.writeHead(403).end();
  try { const data = await readFile(file); res.writeHead(200, { 'Content-Type': types[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' }).end(data); }
  catch { res.writeHead(404).end('No encontrado'); }
}).listen(port, '127.0.0.1', () => console.log(`Horizonte en http://localhost:${port}`));
