import * as M from './model.js';

const $ = (s, r = document) => r.querySelector(s), view = $('#view'), sheet = $('#sheet'), KEY = 'gym';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const P = { plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', check: 'm5 12.5 4.5 4.5L19 7.500', close: 'm6 6 12 12M18 6 6 18', cam: 'M4 8h3l2-3h6l2 3h3v11H4zM12 16.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7', play: 'M8 5v14l11-7z' };
const icon = (n, c = '') => `<svg class="i ${c}" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n]}"/></svg>`;
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const day = d => new Date(d + 'T12:00').toLocaleDateString('es-AR', { weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, '');

/* ---------- datos: quedan en este dispositivo ---------- */
const load = () => { try { const x = JSON.parse(localStorage.getItem(KEY)); return x?.days ? x : null; } catch { return null; } };
let S = load() || M.seed(), open = null; // open: ejercicio abierto en la ventana
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { toast('No se pudo guardar: falta espacio en el teléfono.'); } }
const D = () => S.days[S.tab] || S.days[0], find = id => S.days.flatMap(d => d.list).find(e => e.id === id);
/* lo de otro día que quedó sin terminar pasa solo al historial */
function rollover() {
  for (const d of S.days) { const c = S.cur[d.id]; if (c && c.date !== today() && Date.now() - c.t > 6 * 36e5) { const s = M.close(c, d); if (s) S.log.push(s); delete S.cur[d.id]; } }
}
const draft = {}; // series todavía sin tocar
const setsOf = e => { const c = S.cur[D().id]; return M.fit(c?.ex[e.id] || (draft[e.id] ??= M.fresh(e, S.log)), e); };
function touch(e) {
  const c = S.cur[D().id] ??= { date: today(), t: 0, ex: {} }; c.ex[e.id] ??= setsOf(e); delete draft[e.id]; c.t = Date.now(); return c.ex[e.id];
}

/* fotos y videos: en la base de datos del navegador */
const db = new Promise((ok, no) => { const r = indexedDB.open('gym', 1); r.onupgradeneeded = () => r.result.createObjectStore('media', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const store = async (mode, fn) => { const t = (await db).transaction('media', mode), r = fn(t.objectStore('media')); return new Promise((ok, no) => { t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error); }); };
let media = [];
const shots = id => media.filter(m => m.ex === id);
async function loadMedia() {
  try {
    const all = await store('readonly', s => s.getAll()), gone = all.filter(m => !find(m.ex));
    if (gone.length) await store('readwrite', s => { gone.forEach(m => s.delete(m.id)); return {}; });
    media = all.filter(m => find(m.ex)).sort((a, b) => a.t - b.t).map(m => ({ id: m.id, ex: m.ex, video: m.blob.type.startsWith('video/'), url: URL.createObjectURL(m.blob) })); render();
  } catch { /* sin fotos, el resto funciona igual */ }
}
async function shrink(file) {
  const img = await createImageBitmap(file), k = Math.min(1, 1400 / Math.max(img.width, img.height)), c = document.createElement('canvas');
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return new Promise(ok => c.toBlob(b => ok(b || file), 'image/jpeg', 0.84));
}
async function addMedia(ex, files) {
  for (const f of files) {
    const video = f.type.startsWith('video/'); if (!video && !f.type.startsWith('image/')) { toast('Elegí una foto o un video.'); continue; }
    if (f.size > 250e6) { toast('Ese video es muy pesado. Probá con uno más corto.'); continue; }
    try {
      const blob = video ? f : await shrink(f), m = { id: M.id(), ex, t: Date.now(), blob }; await store('readwrite', s => s.put(m));
      media.push({ id: m.id, ex, video, url: URL.createObjectURL(blob) }); navigator.storage?.persist?.();
    } catch { toast('No se pudo guardar. Puede faltar espacio en el teléfono.'); }
  }
  render(); if (open === ex) exSheet(find(ex));
}

/* ---------- pantalla ---------- */
const thumb = (m, big) => m.video ? `<video src="${m.url}#t=0.1" ${big ? 'controls' : 'muted'} playsinline preload="metadata"></video>${big ? '' : icon('play', 'play')}` : `<img src="${m.url}" alt="">`;
const STATE = ['pendiente', 'hecha', 'no la hice'];
function setRow(e, s, i, sets) {
  const w = M.weight(sets, i), a = `data-ex="${e.id}" data-i="${i}"`, n = `serie ${i + 1}`;
  return `<div class="set ${['', 'done', 'skip'][s.s]}"><button class="tick" data-act="mark" ${a} aria-label="Serie ${i + 1}: ${STATE[s.s]}">${s.s === 1 ? icon('check') : s.s === 2 ? icon('close') : i + 1}</button>
    <div class="num"><button data-act="rep" data-by="-1" ${a} aria-label="Menos, ${n}">${icon('minus')}</button><output>${s.r}</output><button data-act="rep" data-by="1" ${a} aria-label="Más, ${n}">${icon('plus')}</button></div>
    ${e.kg ? `<div class="num"><button data-act="kg" data-by="-1" ${a} aria-label="Bajar peso, ${n}">${icon('minus')}</button><input ${a} inputmode="decimal" enterkeyhint="done" autocomplete="off" maxlength="6" placeholder="kg" value="${M.fmt(w)}" aria-label="Kilos, ${n}"><button data-act="kg" data-by="1" ${a} aria-label="Subir peso, ${n}">${icon('plus')}</button></div>` : ''}</div>`;
}
function exCard(e) {
  const sets = setsOf(e), old = M.last(S.log, e.id), m = shots(e.id);
  return `<article class="ex ${e.kg ? '' : 'nokg'}" id="x-${e.id}"><div class="ex-h"><button class="ex-n" data-act="open" data-ex="${e.id}"><b>${esc(e.name)}</b><span>${M.target(e)}</span></button>
    ${m.length ? `<button class="shot" data-act="open" data-ex="${e.id}" aria-label="Ver ${esc(e.name)}">${thumb(m[0])}</button>` : `<label class="shot" title="Agregar foto o video">${icon('cam')}<input type="file" accept="image/*,video/*" data-ex="${e.id}" aria-label="Agregar foto o video de ${esc(e.name)}"></label>`}</div>
    ${e.note ? `<p class="mute">${esc(e.note)}</p>` : ''}${old ? `<p class="mute">${day(old.date)}: ${old.sets.map(M.setText).join(' · ')}</p>` : ''}
    <div class="sets"><div class="heads" aria-hidden="true"><span>Serie</span><span>${e.sec ? 'Segundos' : 'Reps'}</span>${e.kg ? '<span>Kg</span>' : ''}</div>${sets.map((s, i) => setRow(e, s, i, sets)).join('')}</div></article>`;
}
function bar() {
  const all = D().list.flatMap(setsOf), n = all.filter(s => s.s === M.DONE).length, any = all.some(s => s.s !== M.PENDING);
  $('#bar').innerHTML = `<p>${n} de ${all.length} series</p><button class="btn primary" data-act="finish" ${any ? '' : 'disabled'}>Terminar</button>`;
}
function render() {
  const d = D(); if (!d) { S.days.push({ id: M.id(), name: 'Día 1', note: '', list: [] }); S.tab = 0; return render(); }
  $('#tabs').innerHTML = S.days.map((x, i) => `<button data-act="tab" data-i="${i}" ${x === d ? 'aria-current="page"' : ''}>${esc(x.name)}</button>`).join('') + `<button class="add" data-act="day-new" aria-label="Agregar un día">${icon('plus')}</button>`;
  let b = null;
  view.innerHTML = `${d.note ? `<p class="mute note">${esc(d.note)}</p>` : ''}${S.log.length ? '' : '<p class="mute">Tocá el círculo al hacer la serie. Tocalo otra vez si no la hiciste.</p>'}
    ${d.list.map(e => { const h = e.block !== b && e.block ? `<h2 class="block">${/^\S{1,2}$/.test(e.block) ? 'Bloque ' : ''}${esc(e.block)}</h2>` : ''; b = e.block; return h + exCard(e); }).join('') || '<p class="mute">Todavía no hay ejercicios en este día.</p>'}
    <div class="foot"><button class="link" data-act="ex-new">Agregar ejercicio</button><button class="link" data-act="day">Editar día</button><button class="link" data-act="log">Historial</button><a class="link" href="../">Ir a Horizonte</a></div>`;
  bar();
}
const redraw = e => { $('#x-' + e.id).outerHTML = exCard(e); bar(); };

let toastT;
function toast(msg, label, fn) {
  const t = $('#toast'); t.innerHTML = `<span>${esc(msg)}</span>${label ? `<button>${label}</button>` : ''}`; t.hidden = false;
  if (t.showPopover) { if (t.matches(':popover-open')) t.hidePopover(); t.showPopover(); }
  if (label) $('button', t).onclick = () => { t.hidden = true; fn(); };
  clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, label ? 7000 : 3000);
}
/* borra y deja deshacer */
function undoable(msg, fn) { const before = JSON.stringify(S); fn(); save(); sheet.close(); render(); toast(msg, 'Deshacer', () => { S = JSON.parse(before); save(); render(); }); }

/* ---------- ventanas: cada cambio se guarda solo ---------- */
function show(title, body) {
  const top = sheet.open ? $('.sb', sheet)?.scrollTop : 0;
  sheet.innerHTML = `<div class="sh"><h2>${esc(title)}</h2><button class="btn" data-act="close">Listo</button></div><div class="sb">${body}</div>`;
  if (!sheet.open) sheet.showModal(); $('.sb', sheet).scrollTop = top;
}
const stepper = (label, key, val) => `<div class="line"><span>${label}</span><div class="num"><button data-act="ed" data-k="${key}" data-by="-1" aria-label="Menos ${label.toLowerCase()}">${icon('minus')}</button><output>${val}</output><button data-act="ed" data-k="${key}" data-by="1" aria-label="Más ${label.toLowerCase()}">${icon('plus')}</button></div></div>`;
const text = (label, key, val, hint = '') => `<label class="f">${label}<input data-k="${key}" value="${esc(val)}" maxlength="160" placeholder="${hint}" autocomplete="off"></label>`;
const check = (label, key, on) => `<label class="line"><span>${label}</span><input type="checkbox" data-k="${key}" ${on ? 'checked' : ''}></label>`;
function exSheet(e) {
  open = e.id; const d = D(), blocks = [...new Set(d.list.map(x => x.block).filter(Boolean))], m = shots(e.id);
  show(e.name || 'Nuevo ejercicio', `
    ${m.length ? `<div class="media">${m.map(x => `<figure>${thumb(x, true)}<button class="link bad" data-act="media-del" data-id="${x.id}">Borrar ${x.video ? 'video' : 'foto'}</button></figure>`).join('')}</div>` : ''}
    <div class="row2"><label class="btn">${icon('cam')}Agregar foto o video<input type="file" accept="image/*,video/*" multiple data-ex="${e.id}"></label>${e.name ? `<a class="link" href="https://www.youtube.com/results?search_query=${encodeURIComponent(e.name + ' ejercicio técnica')}" target="_blank" rel="noopener noreferrer">Ver cómo se hace</a>` : ''}</div>
    ${text('Ejercicio', 'name', e.name, 'Sentadilla')}
    <div>${stepper('Series', 'sets', e.reps.length)}${e.reps.map((r, i) => i === 0 || e.vary ? stepper(e.vary ? `${e.sec ? 'Segundos' : 'Reps'}, serie ${i + 1}` : e.sec ? 'Segundos' : 'Repeticiones', 'r' + i, e.vary ? r : [...new Set(e.reps)].join('/')) : '').join('')}
    ${check('Distintas en cada serie', 'vary', e.vary)}${check('Usa peso', 'kg', e.kg)}${check('Por lado', 'side', e.side)}${check('Se mide en segundos', 'sec', e.sec)}</div>
    ${e.kg ? `<div class="f">Los botones + y − cambian de a<div class="pick">${[0.5, 1, 2.5, 5, 10].map(n => `<button data-act="step" data-by="${n}" aria-pressed="${e.step === n}">${M.fmt(n)} kg</button>`).join('')}</div></div>` : ''}
    <div class="f">Bloque<div class="pick">${blocks.map(b => `<button data-act="block" data-b="${esc(b)}" aria-pressed="${e.block === b}">${esc(b)}</button>`).join('')}</div><input data-k="block" value="${esc(e.block)}" maxlength="60" aria-label="Nombre del bloque" placeholder="A, B, C…" autocomplete="off"></div>
    ${text('Nota', 'note', e.note, 'Altura del asiento, agarre…')}
    <div class="row2"><button class="btn" data-act="move" data-by="-1" ${d.list[0] === e ? 'disabled' : ''}>Subir</button><button class="btn" data-act="move" data-by="1" ${d.list.at(-1) === e ? 'disabled' : ''}>Bajar</button><button class="btn bad" data-act="ex-del">Eliminar ejercicio</button></div>`);
}
function daySheet() {
  open = null; const d = D(), i = S.days.indexOf(d);
  show('Editar día', `${text('Nombre', 'd-name', d.name)}${text('Nota', 'd-note', d.note, 'Descansos, recordatorios…')}
    <div class="row2"><button class="btn" data-act="day-move" data-by="-1" ${i ? '' : 'disabled'}>Mover antes</button><button class="btn" data-act="day-move" data-by="1" ${i < S.days.length - 1 ? '' : 'disabled'}>Mover después</button><button class="btn bad" data-act="day-del">Eliminar día</button></div>`);
}
function logSheet() {
  open = null;
  show('Historial', `${S.log.length ? `<ul class="log">${[...S.log].reverse().map(l => `<li><p><b>${esc(l.day)}</b><span>${day(l.date)}</span></p>${l.items.map(x => `<p class="x"><span>${esc(x.name)}</span><span>${x.sets.map(M.setText).join(' · ')}</span></p>`).join('')}<button class="link bad" data-act="log-del" data-id="${l.id}">Borrar</button></li>`).join('')}</ul>` : '<p class="mute">Cuando termines un entrenamiento, queda acá.</p>'}
    <div><p class="mute">Todo se guarda solo en este dispositivo. La copia incluye el plan y el historial, sin las fotos ni los videos.</p><div class="row2"><button class="btn" data-act="export">Descargar copia</button><label class="btn">Recuperar copia<input type="file" accept="application/json,.json" data-import></label></div></div>`);
}

/* ---------- acciones ---------- */
const A = {
  tab: t => { S.tab = +t.i; save(); render(); scrollTo(0, 0); },
  mark: t => { const e = find(t.ex); M.mark(touch(e), +t.i); save(); redraw(e); navigator.vibrate?.(10); },
  rep: t => { const e = find(t.ex), s = touch(e)[+t.i]; s.r = Math.max(1, s.r + t.by * (e.sec ? 5 : 1)); save(); redraw(e); },
  kg: t => { const e = find(t.ex); M.bump(touch(e), +t.i, t.by * e.step); save(); redraw(e); },
  finish: () => { const d = D(), c = S.cur[d.id], s = c && M.close(c, d); if (!s) return; undoable('Entrenamiento guardado.', () => { S.log.push(s); delete S.cur[d.id]; for (const e of d.list) delete draft[e.id]; }); scrollTo(0, 0); },
  open: t => exSheet(find(t.ex)),
  close: () => sheet.close(),
  'ex-new': () => { const d = D(), e = { id: M.id(), name: '', block: d.list.at(-1)?.block || '', reps: [12, 12, 12], sec: false, side: false, kg: true, step: 2.5, note: '' }; d.list.push(e); save(); render(); exSheet(e); $('[data-k=name]', sheet).focus(); },
  'ex-del': () => undoable('Ejercicio eliminado.', () => { D().list = D().list.filter(x => x.id !== open); }),
  ed: t => {
    const e = find(open), by = +t.by, lim = n => Math.min(300, Math.max(1, n));
    if (t.k === 'sets') { if (by > 0 && e.reps.length < 12) e.reps.push(e.reps.at(-1)); else if (by < 0 && e.reps.length > 1) e.reps.pop(); }
    else { const n = by * (e.sec ? 5 : 1); if (e.vary) { const i = +t.k.slice(1); e.reps[i] = lim(e.reps[i] + n); } else e.reps = e.reps.map(r => lim(r + n)); }
    if (t.k !== 'sets') S.cur[D().id]?.ex[e.id]?.forEach((s, i) => { if (!s.s && e.reps[i]) s.r = e.reps[i]; });
    changed(e);
  },
  step: t => { const e = find(open); e.step = +t.by; changed(e); },
  block: t => { const e = find(open); e.block = t.b; regroup(e); changed(e); },
  move: t => { const l = D().list, i = l.findIndex(x => x.id === open), j = i + +t.by; if (j < 0 || j >= l.length) return; const [e] = l.splice(i, 1); l.splice(j, 0, e); const near = l[j - t.by]; if (near && near.block !== e.block) e.block = near.block; changed(e); },
  day: daySheet,
  'day-new': () => { S.days.push({ id: M.id(), name: `Día ${S.days.length + 1}`, note: '', list: [] }); S.tab = S.days.length - 1; save(); render(); daySheet(); },
  'day-del': () => undoable('Día eliminado.', () => { S.days = S.days.filter(x => x !== D()); S.tab = 0; }),
  'day-move': t => { const d = D(), i = S.days.indexOf(d), j = i + +t.by; S.days.splice(i, 1); S.days.splice(j, 0, d); S.tab = j; save(); render(); daySheet(); },
  log: logSheet,
  'log-del': t => undoable('Entrenamiento borrado.', () => { S.log = S.log.filter(x => x.id !== t.id); }),
  'media-del': async t => { if (!confirm('¿Borrar este archivo? No se puede recuperar.')) return; await store('readwrite', s => s.delete(t.id)); const m = media.find(x => x.id === t.id); URL.revokeObjectURL(m.url); media = media.filter(x => x !== m); render(); exSheet(find(open)); },
  export: () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(S)], { type: 'application/json' })); a.download = `gym-${today()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4); }
};
function changed(e) { delete draft[e.id]; save(); render(); exSheet(e); }
/* un ejercicio que cambia de bloque se acomoda junto a los de ese bloque */
function regroup(e) { const l = D().list, rest = l.filter(x => x !== e), k = rest.findLastIndex(x => x.block === e.block); if (k < 0) return; l.splice(l.indexOf(e), 1); l.splice(k + 1, 0, e); }

document.addEventListener('click', ev => { const b = ev.target.closest('[data-act]'); if (b && !b.disabled) A[b.dataset.act]?.(b.dataset); else if (ev.target === sheet) sheet.close(); });
/* al escribir el peso de una serie, las siguientes sin hacer lo siguen al instante */
view.addEventListener('input', ev => {
  const t = ev.target; if (t.inputMode !== 'decimal') return;
  const v = M.parseKg(t.value); if (v === undefined) return;
  const e = find(t.dataset.ex), sets = touch(e); M.setWeight(sets, +t.dataset.i, v); save();
  document.querySelectorAll(`#x-${e.id} .set input`).forEach((x, i) => { if (x !== t) x.value = M.fmt(M.weight(sets, i)); }); bar();
});
view.addEventListener('focusin', ev => { if (ev.target.inputMode === 'decimal') ev.target.select(); });
view.addEventListener('keydown', ev => { if (ev.key === 'Enter' && ev.target.inputMode === 'decimal') ev.target.blur(); });
view.addEventListener('focusout', ev => { const t = ev.target; if (t.inputMode === 'decimal') t.value = M.fmt(M.weight(setsOf(find(t.dataset.ex)), +t.dataset.i)); });
sheet.addEventListener('input', ev => {
  const t = ev.target, k = t.dataset.k; if (!k || t.type === 'checkbox') return; const v = t.value.trim();
  if (k === 'd-name') D().name = v || 'Día'; else if (k === 'd-note') D().note = v; else { const e = find(open); e[k] = v; if (k === 'name') $('.sh h2', sheet).textContent = v || 'Nuevo ejercicio'; }
  save();
});
document.addEventListener('change', async ev => {
  const t = ev.target;
  if (t.type === 'checkbox' && t.dataset.k) { const e = find(open); e[t.dataset.k] = t.checked; if (t.dataset.k === 'vary' && !t.checked) e.reps = e.reps.map(() => e.reps[0]); return changed(e); }
  if (t.dataset.k === 'block') { regroup(find(open)); save(); }
  if (t.type !== 'file' || !t.files.length) return;
  const files = [...t.files]; t.value = '';
  if (t.dataset.ex) return addMedia(t.dataset.ex, files);
  try { const x = JSON.parse(await files[0].text()); if (!Array.isArray(x.days) || !Array.isArray(x.log) || !x.cur) throw 0; undoable('Copia recuperada.', () => { S = x; }); } catch { toast('Ese archivo no es una copia del gym.'); }
});
sheet.addEventListener('close', () => { const e = open && find(open); open = null; if (e && !e.name) { D().list = D().list.filter(x => x !== e); save(); } $('#sheet').querySelectorAll('video').forEach(v => v.pause()); render(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) return; const n = load(); if (n && !sheet.open) { S = n; rollover(); save(); render(); } });

rollover(); save(); render(); loadMedia(); navigator.storage?.persist?.();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
