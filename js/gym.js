/* Gym: una sección privada. El plan, los pesos y el historial van en la parte privada de cada persona;
   las fotos y los videos, en archivos aparte, cada uno con su propia clave guardada en esa parte privada. */
import * as M from './gym-model.js';

export function createGym({ S, St, all, find, put, esc, icon, toast, openSheet, sheet, today, render }) {
  const $ = (s, el = document) => el.querySelector(s), WAIT = 12000; // entre series junta los cambios antes de subirlos
  const act = (a, o = {}) => `data-act="g-${a}" ${Object.entries(o).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ')} data-fk="${esc('g-' + a + Object.values(o).join('|'))}"`;
  const day = d => new Date(d + 'T12:00').toLocaleDateString('es-AR', { weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, '');
  const save = () => St.changed(WAIT), redraw = () => { save(); render(true); };
  const nextN = l => l.reduce((m, x) => Math.max(m, x.n + 1), 0);
  const byN = (a, b) => a.n - b.n || a.created - b.created;
  const days = () => all('gymdays').sort(byN), exs = d => all('gymex').filter(e => e.day === d.id).sort(byN), logs = () => all('gymlog').sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : a.created - b.created);
  const D = () => { const ds = days(); return ds.find(d => d.id === St.pref('gymday')) || ds[0]; };
  const cur = d => { const c = find('gymcur', d.id); return c && !c.deleted ? c : null; };
  const order = (c, list) => list.forEach((x, i) => { if (x.n !== i) put(c, { id: x.id, n: i }); });
  /* guarda cómo estaban unas cosas y devuelve cómo dejarlas igual */
  const snap = items => { const old = items.map(([c, id]) => [c, id, find(c, id)]); return () => { old.forEach(([c, id, x]) => put(c, x ? { ...x, deleted: !!x.deleted } : { id, deleted: true })); redraw(); }; };
  let openEx = null, ready = false;

  const setsOf = (d, e) => { const s = cur(d)?.ex[e.id]; return !s ? M.fresh(e, logs()) : s.length === e.reps.length ? s : M.fit(s.map(x => ({ ...x })), e); };
  /* primera serie tocada: empieza el entrenamiento de hoy */
  function touch(d, e, fn) {
    const c = cur(d) || { id: d.id, date: today(), s: Date.now().toString(36), ex: {}, deleted: false }, sets = setsOf(d, e).map(x => ({ ...x }));
    fn(sets); put('gymcur', { ...c, t: Date.now(), ex: { ...c.ex, [e.id]: sets } }); save(); return sets;
  }
  /* el mismo entrenamiento, cerrado desde dos dispositivos, da un solo registro */
  function finish(d, c) { const s = M.close(c, { name: d.name, list: exs(d) }); if (s) put('gymlog', { ...s, id: `${d.id}-${c.s}`, deleted: false }); put('gymcur', { id: d.id, deleted: true, ex: {} }); return !!s; }
  function prepare() {
    let n = 0;
    for (const e of all('gymex')) if (!e.name && e.id !== openEx) { put('gymex', { id: e.id, deleted: true }); n++; } // nuevo que se cerró sin nombre
    for (const d of days()) { const c = cur(d); if (c && c.date !== today() && Date.now() - c.t > 6 * 36e5) { finish(d, c); n++; } } // quedó sin terminar otro día
    if (!ready) { ready = true; for (const e of S.data.gymex) if (e.deleted && e.media?.length && Date.now() - e.updated > 864e5) { e.media.forEach(m => St.removeMedia(m.id)); put('gymex', { id: e.id, media: [] }); n++; } bringOld(); }
    if (n) save();
  }

  /* ---------- plan inicial y lo cargado en la página suelta anterior ---------- */
  function addPlan(x) {
    const ids = {};
    x.days.forEach(d => {
      const day = days().find(y => y.name === d.name) || put('gymdays', { id: M.id(), name: d.name, note: d.note || '', n: nextN(days()) }), have = exs(day);
      d.list.forEach((e, j) => { const { id, ...rest } = e, y = have.find(z => z.name === e.name) || put('gymex', { ...rest, id: M.id(), day: day.id, n: nextN(have) + j, media: [] }); ids[id] = y.id; });
      const c = x.cur?.[d.id]; if (c && !cur(day)) put('gymcur', { id: day.id, date: c.date, t: c.t, s: c.t.toString(36), deleted: false, ex: Object.fromEntries(Object.entries(c.ex).filter(([k]) => ids[k]).map(([k, v]) => [ids[k], v])) });
    });
    for (const l of x.log || []) put('gymlog', { id: 'v-' + l.id, date: l.date, day: l.day, items: l.items.map(i => ({ ...i, id: ids[i.id] || i.id })), deleted: false });
    return ids;
  }
  const oldBase = () => new Promise(ok => { const r = indexedDB.open('gym', 1); r.onupgradeneeded = () => r.result.createObjectStore('media', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); });
  async function bringOld() {
    let x; try { x = JSON.parse(localStorage.getItem('gym')); } catch { /* no había nada */ }
    if (!x?.days) return;
    const base = await oldBase(), files = base ? await new Promise(ok => { const r = base.transaction('media').objectStore('media').getAll(); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); }) : [];
    if (!files || !S.data) return;
    if (!x.log.length && !Object.keys(x.cur).length && !files.length && days().length) { localStorage.removeItem('gym'); return; }
    const ids = addPlan(x); St.changed(); render(true); let ok = true;
    for (const f of files) if (ids[f.ex] && !find('gymex', ids[f.ex]).media?.some(m => m.from === f.id)) ok = await addFile(ids[f.ex], f.blob, f.id) && ok;
    base?.close(); if (ok) { localStorage.removeItem('gym'); indexedDB.deleteDatabase('gym'); }
  }

  /* ---------- fotos y videos ---------- */
  const urls = new Map(), MAX = 30e6;
  const draw = (src, w, h, max, q) => { const k = Math.min(1, max / Math.max(w, h)), c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k); c.getContext('2d').drawImage(src, 0, 0, c.width, c.height); return q ? c.toDataURL('image/jpeg', q) : c; };
  const firstFrame = blob => new Promise(ok => {
    const v = document.createElement('video'), u = URL.createObjectURL(blob), end = x => { clearTimeout(t); URL.revokeObjectURL(u); ok(x); }, t = setTimeout(() => end(''), 5000);
    v.muted = v.playsInline = true; v.preload = 'auto'; v.onerror = () => end(''); v.onloadeddata = () => { v.currentTime = Math.min(0.2, (v.duration || 1) / 2); };
    v.onseeked = () => { try { end(draw(v, v.videoWidth, v.videoHeight, 220, 0.7)); } catch { end(''); } }; v.src = u; v.load();
  });
  async function addFile(ex, file, from) {
    const video = file.type.startsWith('video/'); let blob = file, p = '';
    if (!video && !file.type.startsWith('image/')) { toast('Elegí una foto o un video.'); return false; }
    if (video && file.size > MAX) { toast(`Ese video pesa ${Math.round(file.size / 1e6)} MB y el máximo es 30. Recortalo a unos segundos.`); return false; }
    try {
      if (video) p = await firstFrame(file);
      else { const img = await createImageBitmap(file), c = draw(img, img.width, img.height, 1400); blob = await new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.84)); p = draw(img, img.width, img.height, 220, 0.7); }
      const m = await St.saveMedia(await blob.arrayBuffer()); if (!S.data) return false;
      urls.set(m.id, URL.createObjectURL(blob)); const e = find('gymex', ex);
      put('gymex', { id: ex, media: [...(e.media || []), { ...m, type: blob.type, p, ...(from ? { from } : {}) }] }); St.changed(); render(true); if (openEx === ex) exSheet(ex);
      return true;
    } catch (er) { toast(/image|decode/i.test(er.message) ? 'No se pudo abrir esa foto.' : er.message); return false; }
  }
  async function loadMedia(m) {
    if (urls.has(m.id)) return; urls.set(m.id, '');
    try { const u = URL.createObjectURL(new Blob([await St.readMedia(m)], { type: m.type })); urls.set(m.id, u); const f = $(`[data-m="${m.id}"]`, sheet); if (f) f.innerHTML = full(m); }
    catch (er) { urls.delete(m.id); const f = $(`[data-m="${m.id}"]`, sheet); if (f) f.innerHTML = `<p class="mute">${esc(er.message)}</p>`; }
  }
  const full = m => { const u = urls.get(m.id); return !u ? `${m.p ? `<img src="${m.p}" alt="">` : ''}<p class="mute">Cargando…</p>` : m.type.startsWith('video/') ? `<video src="${u}" ${m.p ? `poster="${m.p}"` : ''} controls playsinline></video>` : `<img src="${u}" alt="">`; };
  const pickInput = (e, label, many) => `<input type="file" accept="image/*,video/*" ${many ? 'multiple' : ''} data-gym-file="${e.id}" aria-label="${esc(label)}">`;

  /* ---------- pausas ---------- */
  const PAUSES = [60, 90, 120, 180], name = n => n % 60 === 0 && n > 60 ? `${n / 60} min` : n <= 90 ? `${n} s` : M.clock(n);
  let end = 0, span = 0, over = false, tick = null, audio = null, awake = null; // end: a qué hora termina
  const left = () => Math.max(0, Math.ceil((end - Date.now()) / 1000)), lastPause = () => St.pref('pausa') || 90;
  const timerBox = () => `<section class="g-timer ${over ? 'over' : ''}" aria-label="Pausa">${end || over ? `<p class="g-time" role="timer">${over ? '¡A la próxima serie!' : M.clock(left())}</p><div class="btns">${over ? `<button class="btn" ${act('pause', { n: span })}>Repetir ${name(span)}</button>` : `<button class="btn" ${act('pause-add', { n: -15 })}>−15 s</button><button class="btn" ${act('pause-add', { n: 15 })}>+15 s</button>`}<button class="btn" ${act('pause-stop')}>${over ? 'Cerrar' : 'Parar'}</button></div>`
    : `<h2>Pausa</h2><div class="g-pick">${PAUSES.map(n => `<button ${act('pause', { n })}>${name(n)}</button>`).join('')}</div><div class="g-own"><input id="g-own" inputmode="decimal" enterkeyhint="go" autocomplete="off" maxlength="5" placeholder="Otro: 75 o 1:30" aria-label="Otro tiempo, en segundos o minutos y segundos"><button class="btn" ${act('pause-own')} disabled>Empezar</button></div>`}</section>`;
  function beep() {
    navigator.vibrate?.([300, 120, 300]); if (!audio) return;
    for (const k of [0, 0.35, 0.7]) { const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + k; o.frequency.value = 880; g.gain.setValueAtTime(0.001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t + 0.25); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 0.27); }
  }
  function paint(all) {
    if (all) { const b = $('.g-timer'), d = S.data && D(); if (b) b.outerHTML = timerBox(); if ($('.g-bar') && d) $('.g-bar').innerHTML = bar(d); return; }
    document.querySelectorAll('.g-time').forEach(x => { x.textContent = M.clock(left()); });
  }
  const release = () => { awake?.then(w => w?.release()).catch(() => {}); awake = null; };
  function startPause(n) {
    span = n; end = Date.now() + n * 1000; over = false; St.pref('pausa', n); clearInterval(tick);
    try { audio ??= new AudioContext(); audio.resume(); } catch { /* sin sonido, igual se ve */ }
    awake ??= navigator.wakeLock?.request('screen').catch(() => null); // la pantalla no se apaga durante la pausa
    tick = setInterval(() => { if (left()) return paint(); clearInterval(tick); end = 0; over = true; release(); beep(); paint(true); }, 200); paint(true);
  }
  function stopPause() { clearInterval(tick); end = 0; over = false; release(); paint(true); }

  /* ---------- pantalla ---------- */
  const STATE = ['pendiente', 'hecha', 'no la hice'];
  function setRow(e, s, i, sets) {
    const a = { id: e.id, i }, n = `serie ${i + 1}`;
    return `<div class="g-set ${['', 'ok', 'no'][s.s]}"><button class="g-tick" ${act('mark', a)} aria-label="Serie ${i + 1}: ${STATE[s.s]}">${s.s === 1 ? icon('check') : s.s === 2 ? icon('close') : i + 1}</button>
      <div class="g-num"><button ${act('rep', { ...a, by: -1 })} aria-label="Menos, ${n}">${icon('minus')}</button><output>${s.r}</output><button ${act('rep', { ...a, by: 1 })} aria-label="Más, ${n}">${icon('plus')}</button></div>
      ${e.kg ? `<div class="g-num"><button ${act('kg', { ...a, by: -1 })} aria-label="Bajar peso, ${n}">${icon('minus')}</button><input class="g-kg" data-id="${e.id}" data-i="${i}" inputmode="decimal" enterkeyhint="done" autocomplete="off" maxlength="6" placeholder="kg" value="${M.fmt(M.weight(sets, i))}" aria-label="Kilos, ${n}"><button ${act('kg', { ...a, by: 1 })} aria-label="Subir peso, ${n}">${icon('plus')}</button></div>` : ''}</div>`;
  }
  function card(d, e, ls) {
    const sets = setsOf(d, e), old = M.last(ls, e.id), m = e.media?.[0];
    return `<article class="g-ex ${e.kg ? '' : 'nokg'}" id="g-${e.id}"><div class="g-h"><button class="g-name" ${act('open', { id: e.id })}><b>${esc(e.name)}</b><span>${M.target(e)}</span></button>
      ${m ? `<button class="g-pic" ${act('open', { id: e.id, pic: 1 })} aria-label="Ver ${esc(e.name)}">${m.p ? `<img src="${m.p}" alt="">` : ''}${m.type.startsWith('video/') ? icon('play') : ''}</button>` : `<label class="g-pic" title="Agregar foto o video">${icon('cam')}${pickInput(e, `Agregar foto o video de ${e.name}`)}</label>`}</div>
      ${e.note ? `<p class="mute">${esc(e.note)}</p>` : ''}${old ? `<p class="mute">${day(old.date)}: ${old.sets.map(M.setText).join(' · ')}</p>` : ''}
      <div class="g-sets"><div class="g-heads" aria-hidden="true"><span>Serie</span><span>${e.sec ? 'Segundos' : 'Reps'}</span>${e.kg ? '<span>Kg</span>' : ''}</div>${sets.map((s, i) => setRow(e, s, i, sets)).join('')}</div></article>`;
  }
  function bar(d) {
    const s = exs(d).flatMap(e => setsOf(d, e)), n = s.filter(x => x.s === M.DONE).length;
    return `<p>${end ? `<button ${act('top')}>Pausa <b class="g-time">${M.clock(left())}</b></button>` : over ? '¡A la próxima serie!' : `${n} de ${s.length} series`}</p>${end ? `<button class="btn" ${act('pause-stop')}>Parar</button>` : `<button class="btn" ${act('pause', { n: lastPause() })} aria-label="Empezar una pausa de ${name(lastPause())}">${icon('clock')}${name(lastPause())}</button>`}<button class="btn primary" ${act('finish')} ${s.some(x => x.s) ? '' : 'disabled'}>Terminar</button>`;
  }
  function view() {
    prepare(); const d = D(), ds = days(), ls = logs();
    if (!d) return `<div class="empty"><p>Todavía no tenés un plan.</p><div class="btns"><button class="btn primary" ${act('seed')}>Cargar mi plan semanal</button><button class="btn" ${act('day-new')}>Empezar de cero</button></div></div>`;
    let b = null;
    return `<div class="gym"><nav class="g-tabs" aria-label="Días">${ds.map(x => `<button ${act('tab', { id: x.id })} ${x === d ? 'aria-current="true"' : ''}>${esc(x.name)}</button>`).join('')}<button class="add" ${act('day-new')} aria-label="Agregar un día">${icon('plus')}</button></nav>
      ${timerBox()}
      ${d.note ? `<p class="mute">${esc(d.note)}</p>` : ''}${ls.length ? '' : '<p class="mute">Tocá el círculo al hacer la serie. Tocalo otra vez si no la hiciste.</p>'}
      ${exs(d).map(e => { const h = e.block !== b && e.block ? `<h2 class="g-block">${/^\S{1,2}$/.test(e.block) ? 'Bloque ' : ''}${esc(e.block)}</h2>` : ''; b = e.block; return h + card(d, e, ls); }).join('') || '<p class="mute">Todavía no hay ejercicios en este día.</p>'}
      <div class="g-foot"><button class="link" ${act('ex-new')}>Agregar ejercicio</button><button class="link" ${act('day')}>Editar día</button><button class="link" ${act('log')}>Historial</button></div>
      <div class="g-bar">${bar(d)}</div></div>`;
  }
  const patch = id => { const d = D(), el = $('#g-' + id); if (!el) return; const fk = document.activeElement?.dataset?.fk; el.outerHTML = card(d, find('gymex', id), logs()); $('.g-bar').innerHTML = bar(d); if (fk) $(`[data-fk="${CSS.escape(fk)}"]`)?.focus({ preventScroll: true }); };

  /* ---------- ventanas: cada cambio se guarda solo ---------- */
  function show(title, body) {
    const top = sheet.open && $('.sheet-b', sheet)?.scrollTop || 0;
    openSheet(esc(title), `<div class="gym g-sheet">${body}</div>`, null, '<button type="button" class="btn primary" data-act="close">Listo</button>');
    if (sheet.contains(document.activeElement)) document.activeElement.blur(); $('.sheet-b', sheet).scrollTop = top;
  }
  const stepper = (label, key, val) => `<div class="g-line"><span>${label}</span><div class="g-num"><button type="button" ${act('ed', { k: key, by: -1 })} aria-label="Menos ${label.toLowerCase()}">${icon('minus')}</button><output>${val}</output><button type="button" ${act('ed', { k: key, by: 1 })} aria-label="Más ${label.toLowerCase()}">${icon('plus')}</button></div></div>`;
  const text = (label, key, val, hint = '') => `<label class="f"><span>${label}</span><input data-g="${key}" value="${esc(val)}" maxlength="160" placeholder="${hint}" autocomplete="off"></label>`;
  const check = (label, key, on) => `<label class="g-line"><span>${label}</span><input type="checkbox" data-g="${key}" ${on ? 'checked' : ''}></label>`;
  function exSheet(id) {
    openEx = id; const e = find('gymex', id), list = exs(D()), i = list.findIndex(x => x.id === id), blocks = [...new Set(list.map(x => x.block).filter(Boolean))], ms = e.media || [];
    show(e.name || 'Nuevo ejercicio', `${ms.map(m => `<figure><div data-m="${m.id}">${full(m)}</div><button type="button" class="link late" ${act('media-del', { id: m.id })}>Borrar ${m.type.startsWith('video/') ? 'video' : 'foto'}</button></figure>`).join('')}
      <div class="btns"><label class="btn g-file">${icon('cam')}Agregar foto o video${pickInput(e, 'Agregar foto o video', true)}</label>${e.name ? `<a class="link map" href="https://www.youtube.com/results?search_query=${encodeURIComponent(e.name + ' ejercicio técnica')}" target="_blank" rel="noopener noreferrer">Ver cómo se hace</a>` : ''}</div>
      ${text('Ejercicio', 'name', e.name, 'Sentadilla')}
      <div>${stepper('Series', 'sets', e.reps.length)}${e.reps.map((r, k) => k === 0 || e.vary ? stepper(e.vary ? `${e.sec ? 'Segundos' : 'Reps'}, serie ${k + 1}` : e.sec ? 'Segundos' : 'Repeticiones', 'r' + k, r) : '').join('')}
      ${check('Distintas en cada serie', 'vary', e.vary)}${check('Usa peso', 'kg', e.kg)}${check('Por lado', 'side', e.side)}${check('Se mide en segundos', 'sec', e.sec)}</div>
      ${e.kg ? `<div class="f"><span>Los botones + y − cambian de a</span><div class="g-pick">${[0.5, 1, 2.5, 5, 10].map(n => `<button type="button" ${act('step', { by: n })} aria-pressed="${e.step === n}">${M.fmt(n)} kg</button>`).join('')}</div></div>` : ''}
      <div class="f"><span>Bloque</span>${blocks.length ? `<div class="g-pick">${blocks.map(b => `<button type="button" ${act('block', { b })} aria-pressed="${e.block === b}">${esc(b)}</button>`).join('')}</div>` : ''}<input data-g="block" value="${esc(e.block)}" maxlength="60" aria-label="Nombre del bloque" placeholder="A, B, C…" autocomplete="off"></div>
      ${text('Nota', 'note', e.note, 'Altura del asiento, agarre…')}
      <div class="btns"><button type="button" class="btn" ${act('move', { by: -1 })} ${i ? '' : 'disabled'}>Subir</button><button type="button" class="btn" ${act('move', { by: 1 })} ${i < list.length - 1 ? '' : 'disabled'}>Bajar</button><button type="button" class="btn danger" ${act('ex-del')}>Eliminar ejercicio</button></div>`);
    ms.forEach(loadMedia);
  }
  function daySheet() {
    openEx = null; const d = D(), ds = days(), i = ds.indexOf(d);
    show('Editar día', `${text('Nombre', 'd-name', d.name)}${text('Nota', 'd-note', d.note, 'Descansos, recordatorios…')}
      <div class="btns"><button type="button" class="btn" ${act('day-move', { by: -1 })} ${i ? '' : 'disabled'}>Mover antes</button><button type="button" class="btn" ${act('day-move', { by: 1 })} ${i < ds.length - 1 ? '' : 'disabled'}>Mover después</button><button type="button" class="btn danger" ${act('day-del')}>Eliminar día</button></div>`);
  }
  function logSheet() {
    openEx = null; const ls = logs().reverse();
    show('Historial', ls.length ? `<ul class="g-log">${ls.map(l => `<li><p><b>${esc(l.day)}</b><span>${day(l.date)}</span></p>${l.items.map(x => `<p class="mute"><span>${esc(x.name)}</span><span>${x.sets.map(M.setText).join(' · ')}</span></p>`).join('')}<button type="button" class="link late" ${act('log-del', { id: l.id })}>Borrar</button></li>`).join('')}</ul>` : '<p class="mute">Cuando termines un entrenamiento, queda acá.</p>');
  }
  const change = (id, o) => { put('gymex', { id, ...o }); redraw(); exSheet(id); };
  /* un ejercicio que cambia de bloque se acomoda junto a los de ese bloque */
  function regroup(id, block) { put('gymex', { id, block }); const l = exs(D()), e = l.find(x => x.id === id), rest = l.filter(x => x !== e), k = rest.map(x => x.block).lastIndexOf(block); if (k >= 0) { rest.splice(k + 1, 0, e); order('gymex', rest); } }
  const gone = (msg, items, fn) => { const undo = snap(items); fn(); openEx = null; sheet.close(); redraw(); toast(msg, 'Deshacer', undo); };

  const actions = {
    pause: t => startPause(+t.n), 'pause-stop': stopPause, 'pause-add': t => { end = Math.max(Date.now() + 1000, end + t.n * 1000); paint(); },
    'pause-own': () => { const n = M.parseTime($('#g-own').value); if (n) startPause(n); }, top: () => scrollTo({ top: 0, behavior: 'smooth' }),
    seed: () => { addPlan(M.seed()); redraw(); },
    tab: t => { St.pref('gymday', t.id); render(true); scrollTo(0, 0); },
    mark: t => { const e = find('gymex', t.id); touch(D(), e, s => M.mark(s, +t.i)); patch(t.id); },
    rep: t => { const e = find('gymex', t.id); touch(D(), e, s => { s[+t.i].r = Math.max(1, s[+t.i].r + t.by * (e.sec ? 5 : 1)); }); patch(t.id); },
    kg: t => { const e = find('gymex', t.id); touch(D(), e, s => M.bump(s, +t.i, t.by * e.step)); patch(t.id); },
    finish: () => { const d = D(), c = cur(d); if (!c) return; gone('Entrenamiento guardado.', [['gymcur', d.id], ['gymlog', `${d.id}-${c.s}`]], () => finish(d, c)); scrollTo(0, 0); },
    open: t => exSheet(t.id),
    'ex-new': () => { const d = D(), l = exs(d), e = put('gymex', { id: M.id(), day: d.id, n: nextN(l), name: '', block: l.at(-1)?.block || '', reps: [12, 12, 12], vary: false, sec: false, side: false, kg: true, step: 2.5, note: '', media: [] }); exSheet(e.id); $('[data-g=name]', sheet).focus(); },
    'ex-del': () => gone('Ejercicio eliminado.', [['gymex', openEx]], () => put('gymex', { id: openEx, deleted: true })),
    ed: t => {
      const e = find('gymex', openEx), by = +t.by, lim = n => Math.min(300, Math.max(1, n)), n = by * (e.sec ? 5 : 1); let reps = [...e.reps];
      if (t.k === 'sets') { if (by > 0 && reps.length < 12) reps.push(reps.at(-1)); else if (by < 0 && reps.length > 1) reps.pop(); }
      else if (e.vary) reps[+t.k.slice(1)] = lim(reps[+t.k.slice(1)] + n); else reps = reps.map(r => lim(r + n));
      const d = D(), c = cur(d); if (t.k !== 'sets' && c?.ex[e.id]) put('gymcur', { id: d.id, ex: { ...c.ex, [e.id]: c.ex[e.id].map((s, i) => s.s || !reps[i] ? s : { ...s, r: reps[i] }) } });
      change(e.id, { reps });
    },
    step: t => change(openEx, { step: +t.by }),
    block: t => { regroup(openEx, t.b); change(openEx, {}); },
    move: t => { const l = exs(D()), i = l.findIndex(x => x.id === openEx), j = i + +t.by; if (j < 0 || j >= l.length) return; const near = l[j]; [l[i], l[j]] = [l[j], l[i]]; order('gymex', l); change(openEx, { block: near.block }); },
    day: daySheet,
    'day-new': () => { const ds = days(), d = put('gymdays', { id: M.id(), name: `Día ${ds.length + 1}`, note: '', n: nextN(ds) }); St.pref('gymday', d.id); redraw(); daySheet(); },
    'day-del': () => { const d = D(); gone('Día eliminado.', [['gymdays', d.id]], () => put('gymdays', { id: d.id, deleted: true })); },
    'day-move': t => { const ds = days(), i = ds.indexOf(D()), j = i + +t.by, id = ds[i].id; [ds[i], ds[j]] = [ds[j], ds[i]]; order('gymdays', ds); St.pref('gymday', id); redraw(); daySheet(); },
    log: logSheet,
    'log-del': t => gone('Entrenamiento borrado.', [['gymlog', t.id]], () => put('gymlog', { id: t.id, deleted: true })),
    'media-del': t => { if (!confirm('¿Borrar este archivo? No se puede recuperar.')) return; const e = find('gymex', openEx); St.removeMedia(t.id); if (urls.get(t.id)) URL.revokeObjectURL(urls.get(t.id)); urls.delete(t.id); change(openEx, { media: e.media.filter(m => m.id !== t.id) }); }
  };

  /* al escribir el peso de una serie, las siguientes sin hacer lo siguen al instante */
  document.addEventListener('input', ev => {
    const t = ev.target;
    if (t.id === 'g-own') { const n = M.parseTime(t.value), b = t.nextElementSibling; b.disabled = !n; b.textContent = n ? `Empezar ${M.clock(n)}` : 'Empezar'; return; }
    if (t.classList.contains('g-kg')) {
      const v = M.parseKg(t.value); if (v === undefined) return;
      const sets = touch(D(), find('gymex', t.dataset.id), s => M.setWeight(s, +t.dataset.i, v));
      document.querySelectorAll(`#g-${t.dataset.id} .g-kg`).forEach((x, i) => { if (x !== t) x.value = M.fmt(M.weight(sets, i)); });
    } else if (t.dataset.g && t.type !== 'checkbox') {
      const k = t.dataset.g, v = t.value.trim();
      if (k.startsWith('d-')) put('gymdays', { id: D().id, [k.slice(2)]: v || (k === 'd-name' ? 'Día' : '') }); else if (openEx && k !== 'block' && (v || k !== 'name')) { put('gymex', { id: openEx, [k]: v, deleted: false }); if (k === 'name') $('h2', sheet).textContent = v; }
      save();
    }
  });
  document.addEventListener('focusin', ev => { if (ev.target.classList.contains('g-kg')) ev.target.select(); });
  document.addEventListener('keydown', ev => { if (ev.key !== 'Enter') return; if (ev.target.classList.contains('g-kg')) ev.target.blur(); if (ev.target.id === 'g-own') { ev.target.blur(); actions['pause-own'](); } });
  document.addEventListener('focusout', ev => { const t = ev.target; if (t.classList.contains('g-kg') && S.data && t.isConnected) { const e = find('gymex', t.dataset.id); if (e) t.value = M.fmt(M.weight(setsOf(D(), e), +t.dataset.i)); } });
  document.addEventListener('change', async ev => {
    const t = ev.target;
    if (t.dataset.g && t.type === 'checkbox') { const e = find('gymex', openEx); return change(openEx, { [t.dataset.g]: t.checked, ...(t.dataset.g === 'vary' && !t.checked ? { reps: e.reps.map(() => e.reps[0]) } : {}) }); }
    if (t.dataset.g === 'block' && openEx) { regroup(openEx, t.value.trim()); return change(openEx, {}); }
    if (!t.dataset.gymFile) return;
    const files = [...t.files], id = t.dataset.gymFile; t.value = ''; if (files.length) toast('Guardando…');
    let ok = 0; for (const f of files) if (await addFile(id, f)) ok++;
    if (ok) toast(St.hasToken() && !navigator.onLine ? 'Guardado. Se sube cuando vuelva la conexión.' : 'Guardado.');
  });
  sheet.addEventListener('close', () => { if (sheet.open) return; if (!openEx) { if (S.data && sheet.querySelector('.g-sheet')) render(true); return; } openEx = null; sheet.querySelectorAll('video').forEach(v => v.pause()); if (S.data) redraw(); });

  return { view, actions: Object.fromEntries(Object.entries(actions).map(([k, f]) => ['g-' + k, f])), reset() { clearInterval(tick); end = 0; over = false; release(); urls.forEach(u => u && URL.revokeObjectURL(u)); urls.clear(); openEx = null; ready = false; } };
}
