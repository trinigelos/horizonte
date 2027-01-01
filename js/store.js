/* Guardado en la rama "datos" del repo, a través de la API de GitHub. Hay dos tipos de archivo, siempre cifrados (AES-GCM):
   - casa.enc.json: lo compartido. Su clave es al azar y viaja adentro de la parte privada de cada persona.
   - persona-*.enc.json: lo privado de cada uno. Su clave sale de la contraseña de esa persona (PBKDF2).
   - medio-*.enc: fotos y videos del gym, cada uno con una clave propia que va en la parte privada.
   - adjunto-*.enc.json: imágenes y PDF compartidos, con la misma clave que la casa.
   En este dispositivo queda una copia de los dos, también cifrada. */
import { merge, normalize, part, join, uid, makeCode, cleanCode } from './lib.js';

const P = 'horizonte:', BRANCH = 'datos', ITER = 600000, CASA = 'casa.enc.json', PERSON = /^persona-[a-z0-9]+\.enc\.json$/;
const isLocalHost = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
const API = isLocalHost ? location.origin + '/mock-github' : 'https://api.github.com';

const read = k => { try { return JSON.parse(localStorage.getItem(P + k)); } catch { return null; } };
const write = (k, v) => localStorage.setItem(P + k, JSON.stringify(v));
const drop = k => localStorage.removeItem(P + k);

export const S = { data: null, key: null, salt: null, pw: null, state: 'local', msg: '' };
let cfg = read('cfg') || {}, oldKey = null, syncing = null, timer = null, cacheSeq = 0, inviteKey = null;
let V = {}; // por archivo: sha remoto y último contenido guardado
const blank = () => ({ priv: { sha: null, saved: '' }, casa: { sha: null, saved: '' } });
const fileOf = w => w === 'casa' ? CASA : cfg.file;
const text = w => JSON.stringify(part(S.data, w));
const vDirty = w => !!S.data && V[w].saved !== text(w);
const hooks = { render() {}, state() {}, lock() {} };
export const on = h => Object.assign(hooks, h);
export const dirty = () => vDirty('priv') || vDirty('casa');
export const hasToken = () => !!cfg.token;
export const isSetUp = () => !!(cfg.token || cfg.local);
export const remembered = () => !!read('rk');

export function repo() {
  const h = location.hostname;
  const guess = h.endsWith('.github.io') ? { owner: h.split('.')[0], repo: location.pathname.split('/')[1] || h } : { owner: 'trinigelos', repo: 'horizonte' };
  return { owner: cfg.owner || guess.owner, repo: cfg.repo || guess.repo };
}
function setState(state, msg = '') { S.state = state; S.msg = msg; hooks.state(); }

/* ---------- cifrado ---------- */
const te = new TextEncoder(), td = new TextDecoder();
const b64 = buf => { const b = new Uint8Array(buf); let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function deriveKey(pw, salt, iterations = ITER) {
  const base = await crypto.subtle.importKey('raw', te.encode(pw), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
}
async function seal(key, obj, extra = {}) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, te.encode(JSON.stringify(obj)));
  return { app: 'horizonte', v: 1, ...extra, iv: b64(iv), ct: b64(ct) };
}
async function decrypt(env, key) {
  return normalize(JSON.parse(td.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(env.iv) }, key, unb64(env.ct)))));
}
const importKey = raw => crypto.subtle.importKey('raw', unb64(raw), { name: 'AES-GCM' }, true, ['encrypt', 'decrypt']);
const casaKey = () => importKey(S.data.casaKey);
async function encrypt(w) {
  const obj = part(S.data, w);
  if (w === 'casa') return seal(await casaKey(), obj);
  const key = S.key, extra = { iter: ITER, salt: b64(S.salt) };
  if (obj.rec) { // la clave privada, cerrada también con el código de recuperación
    const salt = unb64(obj.rec.salt);
    extra.rec = { ...await seal(await codeKey(obj.rec.code, salt), { k: await rawKey(key) }), salt: obj.rec.salt };
  }
  return seal(key, obj, extra);
}
/* el código es al azar (120 bits), así que no necesita tantas vueltas como una contraseña */
const codeKey = (code, salt) => deriveKey(cleanCode(code), salt, 1000);
const newRec = () => ({ code: makeCode(crypto.getRandomValues(new Uint8Array(24))), salt: b64(crypto.getRandomValues(new Uint8Array(16))) });
const rawKey = async k => b64(await crypto.subtle.exportKey('raw', k));
async function remember() { write('rk', { salt: b64(S.salt), k: await rawKey(S.key) }); }
async function rememberedKey(salt) {
  const r = read('rk'); if (!r || r.salt !== salt) return null;
  return importKey(r.k);
}
async function keyFor(env) {
  if (S.salt && b64(S.salt) === env.salt) return S.key;
  if (!S.pw) throw new Error('NEEDPW');
  return deriveKey(S.pw, unb64(env.salt), env.iter);
}
async function writeCache() {
  if (!S.key || !S.data) return;
  const n = ++cacheSeq, c = { dirty: dirty(), file: cfg.file, sha: { priv: V.priv.sha, casa: V.casa.sha } };
  [c.priv, c.casa] = await Promise.all([encrypt('priv'), encrypt('casa')]);
  if (n === cacheSeq) write('cache', c);
}

/* ---------- GitHub ---------- */
const gh = (path, opts = {}) => fetch(API + path, {
  ...opts, cache: 'no-store',
  headers: { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + cfg.token, 'X-GitHub-Api-Version': '2022-11-28' }
});
const repoPath = () => { const r = repo(); return `/repos/${encodeURIComponent(r.owner)}/${encodeURIComponent(r.repo)}`; };
function httpError(r) {
  const e = new Error({
    401: 'El token no es válido o venció.',
    403: 'El token no puede escribir en el repo. Le falta el permiso Contents: Read and write.',
    404: 'No encuentro el repo. Revisá el nombre y que el token tenga acceso.'
  }[r.status] || `GitHub respondió con un error (${r.status}).`);
  e.status = r.status; return e;
}
/* nombre de archivo → sha de lo que hay en la rama de datos */
async function remoteList() {
  const r = await gh(`${repoPath()}/contents/?ref=${BRANCH}`);
  if (r.status === 404) return {};
  if (!r.ok) throw httpError(r);
  return Object.fromEntries((await r.json()).map(f => [f.name, f.sha]));
}
async function remoteGet(file) {
  const r = await gh(`${repoPath()}/contents/${file}?ref=${BRANCH}`);
  if (r.status === 404) return null;
  if (!r.ok) throw httpError(r);
  const j = await r.json();
  let content = j.encoding === 'base64' && j.content;
  if (!content) { const b = await gh(`${repoPath()}/git/blobs/${j.sha}`); if (!b.ok) throw httpError(b); content = (await b.json()).content; }
  return { file, sha: j.sha, env: JSON.parse(atob(content.replace(/\s/g, ''))) };
}
async function ensureBranch() {
  const r = await gh(`${repoPath()}/git/ref/heads/${BRANCH}`);
  if (r.ok) return;
  if (r.status !== 404) throw httpError(r);
  const rp = await gh(repoPath()); if (!rp.ok) throw httpError(rp);
  const ref = await gh(`${repoPath()}/git/ref/heads/${(await rp.json()).default_branch}`); if (!ref.ok) throw httpError(ref);
  const c = await gh(`${repoPath()}/git/refs`, { method: 'POST', body: JSON.stringify({ ref: 'refs/heads/' + BRANCH, sha: (await ref.json()).object.sha }) });
  if (!c.ok && c.status !== 422) throw httpError(c.status === 404 ? { status: 403 } : c);
}
async function remotePut(w, env) {
  const sha = V[w].sha;
  if (!sha) await ensureBranch();
  return gh(`${repoPath()}/contents/${fileOf(w)}`, {
    method: 'PUT',
    body: JSON.stringify({ message: 'Guardar datos (cifrado)', content: btoa(JSON.stringify(env)), branch: BRANCH, ...(sha ? { sha } : {}) })
  });
}
/* combina lo que llegó de GitHub con lo que hay en pantalla */
async function absorb(w, rem) {
  let data, key;
  if (w === 'casa') {
    try { data = await decrypt(rem.env, await casaKey()); } catch { throw new Error('En ese repo ya hay una casa creada. Para sumarte, entrá con una invitación.'); }
  } else {
    key = await keyFor(rem.env);
    try { data = await decrypt(rem.env, key); } catch { throw new Error('NEEDPW'); }
  }
  if (!S.data) return;
  const other = w === 'casa' ? 'priv' : 'casa', mine = { [w]: merge(part(S.data, w), data), [other]: part(S.data, other) };
  S.data = join(mine.priv, mine.casa);
  V[w] = { sha: rem.sha, saved: JSON.stringify(part(data, w)) };
  if (key && key !== S.key) { S.key = key; S.salt = unb64(rem.env.salt); if (remembered()) await remember(); }
}

/* ---------- guardar / sincronizar ---------- */
export function changed(wait = 2500) {
  writeCache();
  if (!cfg.token) { setState('local'); return; }
  setState('pending');
  clearTimeout(timer); timer = setTimeout(sync, wait);
}
export function sync() {
  clearTimeout(timer);
  if (!S.key || !cfg.token) return Promise.resolve();
  if (!syncing) syncing = doSync().finally(() => { syncing = null; });
  return syncing;
}
async function doSync() {
  setState('pending');
  try {
    for (const w of ['casa', 'priv']) {
      for (let i = 0; i < 6 && vDirty(w); i++) {
        const sent = text(w), res = await remotePut(w, await encrypt(w));
        if (!S.data) return;
        if (res.ok) { V[w] = { sha: (await res.json()).content.sha, saved: sent }; break; }
        if (res.status === 404 && V[w].sha) { V[w].sha = null; continue; } // borraron la rama o el archivo: se crea de nuevo
        if (![409, 422].includes(res.status)) throw httpError(res);
        const rem = await remoteGet(fileOf(w));
        if (rem) { await absorb(w, rem); hooks.render(); } else V[w].sha = null;
        if (i === 5) throw new Error('No se pudo guardar. Probá de nuevo en un rato.');
      }
    }
    await writeCache();
    if (dirty()) { setState('pending'); clearTimeout(timer); timer = setTimeout(sync, 2500); } else setState('ok');
  } catch (e) { fail(e); }
}
async function fetchNews() {
  const list = await remoteList(); let news = false;
  for (const w of ['casa', 'priv']) {
    const sha = list[fileOf(w)];
    if (!S.key || syncing || !sha || sha === V[w].sha) continue;
    const rem = await remoteGet(fileOf(w));
    if (rem && S.key && !syncing) { await absorb(w, rem); news = true; }
  }
  return news;
}
export async function pull() {
  if (!cfg.token || !S.key || syncing) return;
  try {
    flushMedia();
    if (await fetchNews()) { await writeCache(); hooks.render(); }
    if (!S.key || syncing) return;
    if (dirty()) return sync(); setState('ok');
  } catch (e) { fail(e); }
}
function fail(e) {
  if (e.message === 'NEEDPW') { oldKey = S.key; drop('rk'); lock(); return; }
  setState('error', e instanceof TypeError ? 'Sin conexión. Los cambios quedan guardados en este dispositivo y se suben cuando vuelva.' : e.message);
}
export function lock() {
  clearTimeout(timer);
  S.data = S.key = S.pw = S.salt = null; V = blank();
  hooks.lock();
}

/* ---------- adjuntos ---------- */
const attach = id => `adjunto-${id}.enc.json`, LOCAL_FILES = 'hz-adjuntos';
const localFiles = async () => { try { return await caches.open(LOCAL_FILES); } catch { return null; } };
export async function uploadFile(bytes) {
  const id = uid(), key = await casaKey(), iv = crypto.getRandomValues(new Uint8Array(12));
  const env = JSON.stringify({ app: 'horizonte', v: 1, iv: b64(iv), ct: b64(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes)) });
  try {
    await ensureBranch();
    const body = JSON.stringify({ message: 'Guardar adjunto (cifrado)', content: btoa(env), branch: BRANCH });
    for (let i = 0; ; i++) {
      const r = await gh(`${repoPath()}/contents/${attach(id)}`, { method: 'PUT', body });
      if (r.ok) break;
      if (r.status !== 409 || i === 4) throw httpError(r); // 409: justo se estaba guardando otra cosa
      await new Promise(ok => setTimeout(ok, 400 * (i + 1)));
    }
  } catch (e) { throw offline(e); }
  (await localFiles())?.put(attach(id), new Response(env));
  return id;
}
export async function readFile(id) {
  const store = await localFiles(), hit = await store?.match(attach(id));
  let env = hit && await hit.json();
  if (!env) {
    let rem; try { rem = await remoteGet(attach(id)); } catch (e) { throw offline(e); }
    if (!rem) throw new Error('El archivo ya no está en GitHub.');
    env = rem.env; store?.put(attach(id), new Response(JSON.stringify(env)));
  }
  return crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(env.iv) }, await casaKey(), unb64(env.ct));
}
export async function deleteFile(id) {
  try {
    for (let i = 0; ; i++) {
      const sha = (await remoteList())[attach(id)]; if (!sha) break;
      const r = await gh(`${repoPath()}/contents/${attach(id)}`, { method: 'DELETE', body: JSON.stringify({ message: 'Borrar adjunto', sha, branch: BRANCH }) });
      if (r.ok || r.status === 404) break;
      if (r.status !== 409 || i === 4) throw httpError(r);
      await new Promise(ok => setTimeout(ok, 400 * (i + 1)));
    }
  } catch (e) { throw offline(e); }
  (await localFiles())?.delete(attach(id));
}

/* ---------- fotos y videos del gym ---------- */
/* Quedan primero en este dispositivo, cifrados, y en una cola para subir: así andan aunque en el gimnasio no haya señal. */
const medio = id => `medio-${id}.enc`, queue = () => read('cola') || [];
const bytesOf = s => { const t = atob(s.replace(/\s/g, '')), b = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) b[i] = t.charCodeAt(i); return b; };
export const unsent = () => queue().filter(x => x.op === 'put').length;
export async function saveMedia(bytes) {
  const id = uid(), raw = crypto.getRandomValues(new Uint8Array(32)), k = b64(raw), iv = crypto.getRandomValues(new Uint8Array(12)), files = await localFiles();
  if (!files) throw new Error('Este navegador no permite guardar archivos.');
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await importKey(k), bytes)), pack = new Uint8Array(12 + ct.length); pack.set(iv); pack.set(ct, 12);
  try { await files.put(medio(id), new Response(pack)); } catch { throw new Error('No hay espacio en este dispositivo para guardarlo.'); }
  write('cola', [...queue(), { id, op: 'put' }]); flushMedia();
  return { id, k };
}
export async function readMedia(m) {
  const files = await localFiles(), hit = await files?.match(medio(m.id)); let pack = hit && new Uint8Array(await hit.arrayBuffer());
  if (!pack) {
    if (!cfg.token) throw new Error('Este archivo no está en este dispositivo.');
    try {
      const r = await gh(`${repoPath()}/contents/${medio(m.id)}?ref=${BRANCH}`);
      if (r.status === 404) throw new Error('Todavía no se terminó de subir desde el otro dispositivo.'); if (!r.ok) throw httpError(r);
      const j = await r.json(); let c = j.encoding === 'base64' && j.content;
      if (!c) { const b = await gh(`${repoPath()}/git/blobs/${j.sha}`); if (!b.ok) throw httpError(b); c = (await b.json()).content; }
      pack = bytesOf(c);
    } catch (e) { throw offline(e); }
    files?.put(medio(m.id), new Response(pack)).catch(() => {});
  }
  return crypto.subtle.decrypt({ name: 'AES-GCM', iv: pack.slice(0, 12) }, await importKey(m.k), pack.slice(12));
}
export async function removeMedia(id) { write('cola', [...queue().filter(x => x.id !== id), { id, op: 'del' }]); (await localFiles())?.delete(medio(id)); flushMedia(); }
let flushing = null;
export function flushMedia() {
  if (!cfg.token || !queue().length) return Promise.resolve();
  return flushing ??= (async () => {
    try {
      await ensureBranch();
      for (let job, n = 0; cfg.token && (job = queue()[0]);) {
        let r;
        if (job.op === 'put') {
          const hit = await (await localFiles())?.match(medio(job.id));
          r = hit ? await gh(`${repoPath()}/contents/${medio(job.id)}`, { method: 'PUT', body: JSON.stringify({ message: 'Guardar archivo (cifrado)', content: b64(await hit.arrayBuffer()), branch: BRANCH }) }) : { ok: true };
          if (r.status === 422) r = (await remoteList())[medio(job.id)] ? { ok: true } : r; // ya estaba subido
        } else {
          const sha = (await remoteList())[medio(job.id)];
          r = sha ? await gh(`${repoPath()}/contents/${medio(job.id)}`, { method: 'DELETE', body: JSON.stringify({ message: 'Borrar archivo', sha, branch: BRANCH }) }) : { ok: true };
        }
        if (r.ok || (job.op === 'del' && r.status === 404)) { write('cola', queue().filter(x => x.id !== job.id || x.op !== job.op)); n = 0; continue; }
        if (r.status !== 409 || ++n > 4) throw httpError(r); // 409: justo se estaba guardando otra cosa
        await new Promise(ok => setTimeout(ok, 400 * n));
      }
    } catch { /* queda en la cola y se intenta de nuevo en la próxima sincronización */ } finally { flushing = null; }
  })();
}

/* ---------- entrar ---------- */
/* Devuelve qué pantalla corresponde: connect, create, password u open */
export async function start() {
  if (!isSetUp()) return { screen: 'connect' };
  V = blank();
  const cache = read('cache');
  let people = [], err = null;
  if (cfg.token) {
    try {
      const list = await remoteList();
      const files = Object.keys(list).filter(f => PERSON.test(f)), own = cfg.file && files.includes(cfg.file) ? [cfg.file] : cache ? [] : files;
      people = (await Promise.all(own.map(remoteGet))).filter(Boolean);
    } catch (e) { err = offline(e); }
  }
  if (inviteKey) return { screen: 'create', invited: true };
  if (!people.length && !cache) return err ? { screen: 'connect', error: err.message } : { screen: 'create' };
  const ctx = { people: people.length ? people : [{ file: cache.file, sha: cache.sha.priv, env: cache.priv }], cache, err };
  for (const p of ctx.people) {
    const key = await rememberedKey(p.env.salt).catch(() => null);
    if (key) { try { await open(p, ctx, key, null); return { screen: 'open' }; } catch { drop('rk'); } }
  }
  return { screen: 'password', ...ctx };
}
const offline = e => e instanceof TypeError ? new Error('No hay conexión con GitHub.') : e;
async function open(person, { cache, err }, key, pw) {
  let priv = await decrypt(person.env, key), casa = normalize({}), late = err;
  const seen = JSON.stringify(part(priv, 'priv')), shared = await importKey(priv.casaKey), v = blank();
  v.priv = { sha: person.sha, saved: cfg.token && !(cache && person.env === cache.priv && cache.dirty) ? seen : '' };
  if (cfg.token && !err) {
    try {
      const rem = await remoteGet(CASA);
      if (rem) { casa = await decrypt(rem.env, shared); v.casa = { sha: rem.sha, saved: JSON.stringify(part(casa, 'casa')) }; }
    } catch (e) { late = offline(e); }
  }
  if (cache && cache.file === person.file) { // sumo lo que haya quedado sin subir en este dispositivo
    const keys = [key, oldKey, await rememberedKey(cache.priv.salt)].filter(Boolean);
    if (pw && cache.priv.salt !== person.env.salt) keys.push(await deriveKey(pw, unb64(cache.priv.salt), cache.priv.iter));
    if (cache.dirty) for (const k of keys) { try { priv = merge(await decrypt(cache.priv, k), priv); break; } catch { /* pruebo la siguiente */ } }
    if (cache.dirty || !v.casa.sha) {
      try { casa = merge(await decrypt(cache.casa, shared), casa); if (!v.casa.sha) v.casa = { sha: cache.sha.casa, saved: cache.dirty ? '' : JSON.stringify(part(casa, 'casa')) }; } catch { /* la copia era de otra casa */ }
    }
  }
  oldKey = null; V = v;
  Object.assign(S, { data: join(priv, casa), key, pw, salt: unb64(person.env.salt) });
  cfg.file = person.file; write('cfg', cfg);
  await writeCache();
  if (late) setState('error', late.message); else setState(cfg.token ? 'ok' : 'local');
  if (cfg.token && !late && dirty()) sync();
}
export async function unlock(ctx, pw, keep) {
  for (const p of ctx.people) {
    const key = await deriveKey(pw, unb64(p.env.salt), p.env.iter);
    try { await decrypt(p.env, key); } catch { continue; }
    await open(p, ctx, key, pw);
    if (keep) await remember(); else drop('rk');
    return true;
  }
  return false;
}
/* entra con el código de recuperación y deja una contraseña nueva */
export async function recover(ctx, code, pw) {
  for (const p of ctx.people) {
    if (!p.env.rec) continue;
    let key;
    try { key = await importKey((await decrypt(p.env.rec, await codeKey(code, unb64(p.env.rec.salt)))).k); } catch { continue; }
    await open(p, ctx, key, null);
    await setPassword(pw);
    return true;
  }
  return false;
}
/* devuelve el código de esta persona; si todavía no tiene, lo crea y lo guarda */
export async function recoveryCode() {
  if (!S.data.rec) { S.data.rec = newRec(); changed(); }
  if (cfg.token && dirty()) await sync();
  return { code: S.data.rec.code, saved: !cfg.token || !dirty() };
}
export async function create(pw, name) {
  if (cfg.token) { // la contraseña es lo que distingue a cada persona al entrar en un dispositivo nuevo
    const files = Object.keys(await remoteList()).filter(f => PERSON.test(f));
    for (const p of await Promise.all(files.map(remoteGet))) {
      const ok = await deriveKey(pw, unb64(p.env.salt), p.env.iter).then(k => decrypt(p.env, k)).then(() => true, () => false);
      if (ok) throw new Error('Elegí otra contraseña.');
    }
  }
  const me = uid(), t = Date.now();
  V = blank();
  S.salt = crypto.getRandomValues(new Uint8Array(16)); S.pw = pw; S.key = await deriveKey(pw, S.salt);
  S.data = { ...normalize({}), me, casaKey: inviteKey || b64(crypto.getRandomValues(new Uint8Array(32))), rec: newRec() };
  S.data.marks = { 's|name': { v: name, t }, ['p|' + me]: { v: name, t } };
  inviteKey = null; cfg.file = `persona-${me}.enc.json`; write('cfg', cfg);
  await remember(); changed(); await sync();
}
async function checkRepo() {
  const r = await gh(repoPath()); if (!r.ok) throw httpError(r);
  await ensureBranch();
}
export async function connect(token, owner, name) {
  const before = cfg, v = V;
  cfg = { ...(S.data ? { file: cfg.file } : {}), token: token.trim(), owner: owner.trim(), repo: name.trim() };
  try {
    await checkRepo();
    if (S.data) { V = blank(); await fetchNews(); }
    write('cfg', cfg);
  } catch (e) {
    cfg = before; if (S.data) V = v;
    throw e.message === 'NEEDPW' ? new Error('La contraseña cambió en otro dispositivo. Bloqueá y volvé a entrar.') : offline(e);
  }
  if (S.data) { await sync(); hooks.render(); }
}

/* ---------- invitación ---------- */
/* Lleva el acceso al repo y la clave de lo compartido. Nunca incluye nada de la parte privada. */
export async function invite(token) {
  const mine = cfg;
  cfg = { ...cfg, token: token.trim() };
  try { const r = await gh(repoPath()); if (!r.ok) throw httpError(r); } catch (e) { throw offline(e); } finally { cfg = mine; }
  const r = repo();
  return 'hz1.' + b64(te.encode(JSON.stringify({ o: r.owner, r: r.repo, t: token.trim(), k: S.data.casaKey })));
}
export async function acceptInvite(code) {
  let i;
  try { i = JSON.parse(td.decode(unb64(code.replace(/\s/g, '').replace(/^hz1\./, '')))); if (!i.t || unb64(i.k).length !== 32) throw 0; } catch { throw new Error('La invitación está incompleta. Copiala de nuevo, entera.'); }
  await connect(i.t, i.o, i.r); inviteKey = i.k;
}
export const forgetInvite = () => { inviteKey = null; };
export function useLocal() { cfg = { local: true }; write('cfg', cfg); }
export function disconnect() { cacheSeq++; globalThis.caches?.delete(LOCAL_FILES); ['cfg', 'cache', 'rk', 'cola', 'pref:gymday'].forEach(drop); cfg = {}; inviteKey = null; lock(); }
export async function changePassword(old, next) {
  const byCode = S.data.rec && cleanCode(old) === cleanCode(S.data.rec.code);
  if (!byCode && (await rawKey(await deriveKey(old, S.salt))) !== (await rawKey(S.key))) throw new Error('La contraseña actual no es correcta.');
  await setPassword(next);
}
async function setPassword(next) {
  S.salt = crypto.getRandomValues(new Uint8Array(16)); S.pw = next; S.key = await deriveKey(next, S.salt);
  await remember();
  V.priv.saved = ''; changed(); await sync();
}
export const pref = (k, v) => v === undefined ? read('pref:' + k) : write('pref:' + k, v);
