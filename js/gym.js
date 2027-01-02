/* Gym: una sección privada. El plan, los pesos y el historial van en la parte privada de cada persona;
   las fotos y los videos, en archivos aparte, cada uno con su propia clave guardada en esa parte privada. */
import * as M from './gym-model.js';
import * as T from './gym-stats.js';
import { createPause, PAUSES, pauseName, isApple } from './pause.js';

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
    fn(sets); put('gymcur', { ...c, t: Date.now(), ex: { ...c.ex, [e.id]: sets } });
    const kgs = e.kg ? sets.map((_, i) => M.weight(sets, i)) : []; // cada peso queda anotado al instante para la próxima vez
    if (kgs.some(k => k != null) && kgs.join() !== (e.kgs || []).join()) put('gymex', { id: e.id, kgs });
    save(); return sets;
  }
  /* el mismo entrenamiento, cerrado desde dos dispositivos, da un solo registro */
  function finish(d, c) { const s = M.close(c, { name: d.name, list: exs(d) }); if (s) put('gymlog', { ...s, id: `${d.id}-${c.s}`, deleted: false }); put('gymcur', { id: d.id, deleted: true, ex: {} }); return !!s; }
  function prepare() {
    let n = 0;
    for (const e of all('gymex')) if (!e.name && e.id !== openEx) { put('gymex', { id: e.id, deleted: true }); n++; } // nuevo que se cerró sin nombre
    if (!S.data.marks['g|paso']) { for (const e of all('gymex')) if (e.step === 2.5) put('gymex', { id: e.id, step: 1 }); S.data.marks['g|paso'] = { v: 1, t: Date.now() }; if (days().length) n++; } // los botones pasan a sumar de a 1 kg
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
  const P = createPause({ St, info: () => S.data ? leftText(D()) : '', paint });
  const timerBox = () => `<section class="g-timer ${P.over ? 'over' : ''}" aria-label="Pausa">${P.end || P.over ? `<p class="g-time" role="timer">${P.over ? '¡A la próxima serie!' : M.clock(P.left())}</p>${P.over ? `<p>${phrase()}</p>` : ''}<div class="btns">${P.over ? `<button class="btn" ${act('pause', { n: P.span })}>Repetir ${pauseName(P.span)}</button>` : `<button class="btn" ${act('pause-add', { n: -15 })}>−15 s</button><button class="btn" ${act('pause-add', { n: 15 })}>+15 s</button>`}<button class="btn" ${act('pause-stop')}>${P.over ? 'Cerrar' : 'Parar'}</button></div>`
    : `<div class="g-line"><h2>Pausa</h2><button class="link" ${act('pause-set')}>Pantalla bloqueada</button></div><div class="g-pick">${PAUSES.map(n => `<button ${act('pause', { n })}>${pauseName(n)}</button>`).join('')}</div><div class="g-own"><input id="g-own" inputmode="decimal" enterkeyhint="go" autocomplete="off" maxlength="5" placeholder="Otro: 75 o 1:30" aria-label="Otro tiempo, en segundos o minutos y segundos"><button class="btn" ${act('pause-own')} disabled>Empezar</button></div>`}</section>`;
  function paint(all) {
    if (all) { const b = $('.g-timer'), d = S.data && D(); if (b) b.outerHTML = timerBox(); if ($('.g-bar') && d) $('.g-bar').innerHTML = bar(d); return; }
    document.querySelectorAll('.g-time').forEach(x => { x.textContent = M.clock(P.left()); });
  }
  function pauseSheet() {
    openEx = null; const m = P.mode(), perm = globalThis.Notification?.permission;
    const opt = (k, t, p) => `<button type="button" class="g-opt" ${act('pause-mode', { k })} aria-pressed="${m === k}"><b>${t}</b><span>${p}</span></button>`;
    show('Pausa con el celular bloqueado', `${opt('audio', 'Mostrarla en la pantalla bloqueada', 'Aparece donde suelen estar los controles de la música. Play repite la pausa; las flechas eligen otro tiempo. Al terminar suena una alarma. Corta la música que estés escuchando.')}
      ${isApple ? opt('atajo', 'Usar el temporizador del iPhone', 'Vibra, se repite desde la pantalla bloqueada y no corta la música. Hay que prepararlo una sola vez.') : ''}
      ${opt('app', 'Solo acá', 'No corta la música, pero con el celular bloqueado puede no avisar.')}
      ${m === 'atajo' ? '<div><h3>Prepararlo una vez</h3><ol class="steps"><li>Abrí la app <b>Atajos</b> y creá uno nuevo.</li><li>Agregá la acción <b>Iniciar temporizador</b>.</li><li>En la duración, elegí <b>Entrada del atajo</b>, en <b>segundos</b>.</li><li>Ponele de nombre <b>Pausa</b>.</li></ol><p class="mute">Después, al elegir un tiempo acá, arranca el del iPhone. Volvés con «Horizonte», arriba a la izquierda.</p></div>' : ''}
      ${m === 'atajo' ? '' : perm === 'granted' ? '<p class="mute">Los avisos con vibración están activados.</p>' : perm === 'denied' ? '<p class="mute">Los avisos están bloqueados para Horizonte. Se activan en los ajustes del teléfono.</p>' : perm ? `<button type="button" class="btn" ${act('pause-notify')}>Activar aviso con vibración</button>` : isApple ? '<p class="mute">Para que además vibre, agregá Horizonte a la pantalla de inicio y abrila desde ahí.</p>' : ''}`);
  }

  /* ---------- semana ---------- */
  const PHRASES = ['Una serie más. Después otra.', 'Hoy también cuenta.', 'Lo difícil era venir, y ya viniste.', 'La que empezó no te reconocería.', 'Peso arriba, excusas abajo.', 'Nadie se arrepiente de haber entrenado.', 'Respirá. Agarrá la barra. Dale.', 'Esto es lo que se nota en tres meses.', 'Más fuerte que la semana pasada.', 'No hace falta ganas, hace falta empezar.', 'Cada serie es un voto por vos.', 'Terminá lo que empezaste.'];
  const phrase = () => PHRASES[(new Date().getDate() + logs().length * 5 + Math.floor(Date.now() / 36e5)) % PHRASES.length];
  let screen = 'day', back = 0;
  const plan = () => days().map(d => ({ ...d, list: exs(d) }));
  const goal = () => S.data.marks['g|meta']?.v || Math.min(7, days().filter(d => /^d[ií]a\b/i.test(d.name) || /^día/i.test(d.name)).length || days().length || 3);
  const muscleOf = i => { const e = find('gymex', i.id); return e ? T.muscle(e) : T.guess(i.name); };
  /* lo terminado más lo que se está haciendo ahora */
  const live = () => [...logs(), ...days().flatMap(d => { const c = cur(d), l = c && M.close(c, { name: d.name, list: exs(d) }); return l ? [{ ...l, live: d.id }] : []; })];
  const leftText = d => { if (!d) return ''; const s = exs(d).flatMap(e => setsOf(d, e)), n = s.filter(x => !x.s).length; return n ? `${n === 1 ? 'Falta' : 'Faltan'} ${n} ${n === 1 ? 'serie' : 'series'}` : 'No falta ninguna'; };
  const times = n => `${n} ${n === 1 ? 'vez' : 'veces'}`, weeks = n => `${n} ${n === 1 ? 'semana' : 'semanas'}`;
  function strip() {
    const ls = live(), mon = T.monday(today()), set = new Set(T.inWeek(ls, mon).map(l => l.date)), v = set.size, r = T.streak(ls, goal(), today());
    return `<button class="g-week" ${act('week')}><span class="g-dots" aria-hidden="true">${[...'LMMJVSD'].map((x, i) => { const d = T.plus(mon, i); return `<i class="${set.has(d) ? 'on' : ''} ${d === today() ? 'now' : ''}">${x}</i>`; }).join('')}</span><span><b>Fuiste ${times(v)}</b>${r ? ` · ${weeks(r)} de racha` : ' esta semana'}</span></button>`;
  }
  const GAIN = { kg: 'Aumentaste peso', reps: 'Aumentaste reps', sec: 'Aumentaste segundos' };
  const gainRow = g => `<li class="g-gain"><span>${GAIN[g.type]}</span><b>${M.fmt(g.from)} → ${M.fmt(g.to)}${g.type === 'kg' ? ' kg' : g.type === 'sec' ? ' s' : ''}</b><span>${esc(g.name)}</span></li>`;
  function weekView() {
    const ls = live(), mon = T.plus(T.monday(today()), -7 * back), wk = T.inWeek(ls, mon), now = !back, v = T.visits(ls, mon), G = goal(), sc = T.score(ls, mon, G), r = T.streak(ls, G, today()), have = T.byMuscle(wk, muscleOf), gs = T.gains(ls, mon), pl = plan();
    const ms = T.MUSCLES.filter(m => have[m] || pl.some(d => d.list.some(e => T.muscle(e) === m))).sort((a, b) => (have[b] || 0) - (have[a] || 0)), next = now && T.bestDay(pl, have), one = d => new Date(d + 'T12:00').toLocaleDateString('es-AR', { day: 'numeric', month: 'short' }).replace('.', '');
    const tips = now ? pl.flatMap(d => d.list).map(e => ({ e, a: T.advice(e, logs()) })).filter(x => x.a) : [], rank = { up: 0, more: 1, down: 2, add: 3, hold: 4, set: 5 }; tips.sort((a, b) => rank[a.a.do] - rank[b.a.do]);
    return `<div class="g-line"><button class="ib" ${act('week-go', { by: 1 })} aria-label="Semana anterior">${icon('left')}</button><h2>${now ? 'Esta semana' : `${one(mon)} al ${one(T.plus(mon, 6))}`}</h2><button class="ib" ${act('week-go', { by: -1 })} aria-label="Semana siguiente" ${now ? 'disabled' : ''}>${icon('right')}</button></div>
      <section class="g-score"><p class="g-huge">${sc.total}</p><p><b>puntos de 100</b><br>Ir ${sc.go}/50 · Completar ${sc.sets}/30 · Mejorar ${sc.better}/20</p></section>
      <div class="g-two"><p><b class="g-big">${v}/${G}</b>${v === 1 ? 'día entrenado' : 'días entrenados'}</p><p><b class="g-big">${r}</b>${r === 1 ? 'semana' : 'semanas'} de racha</p></div>
      ${now ? `<p class="g-say">${v >= G ? '¡Semana cumplida! ' : r ? `Te ${G - v === 1 ? 'falta 1 día' : `faltan ${G - v} días`} para no cortar la racha. ` : ''}${phrase()}</p>` : ''}
      ${next ? `<section class="g-next"><h2>Aprovechá: ${esc(next.name)}</h2><p>Te acerca a la hipertrofia de ${next.helps.slice(0, 3).map(x => `<b>${x.m}</b> (+${x.n})`).join(', ')}.</p><button class="btn" ${act('tab', { id: next.id })}>Ir a ${esc(next.name)}</button></section>` : ''}
      ${gs.length ? `<section><h2>Mejoras</h2><ul>${gs.map(gainRow).join('')}</ul></section>` : ''}
      <section><h2>Series por músculo</h2>${ms.length ? `<ul class="g-mus">${ms.map(m => { const n = have[m] || 0; return `<li><p><span>${m}</span><b>${n}</b></p><div class="g-track"><i style="width:${Math.min(100, n / T.FULL * 100)}%"></i></div><p class="mute">${n >= T.FULL ? '¡20 series! Ya está, descansalo.' : n >= T.GROW ? 'En zona de hipertrofia' : `A ${T.GROW - n} ${T.GROW - n === 1 ? 'serie' : 'series'} de la zona de hipertrofia`}</p></li>`; }).join('')}</ul><p class="mute">La marca son 10 series por semana, una referencia general para hipertrofia. La barra llega a 20.</p>` : '<p class="mute">Todavía no hay series.</p>'}</section>
      <section><h2>Día por día</h2><ul class="g-days">${['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'].map((n, i) => { const d = T.plus(mon, i), x = wk.filter(l => l.date === d); return `<li class="${x.length ? 'on' : ''}"><span>${n} ${+d.slice(8)}</span><span>${x.map(l => `<button class="link" ${l.live ? act('tab', { id: l.live }) : act('log-one', { id: l.id })}>${esc(l.day)}, ${T.doneSets(l)} series</button>`).join('') || (d > today() ? '' : '–')}</span></li>`; }).join('')}</ul></section>
      ${tips.length ? `<section><h2>La próxima vez</h2><ul class="g-tips">${tips.map(({ e, a }) => `<li><p><b>${esc(e.name)}</b>${a.text}</p>${a.by ? `<button class="btn ${a.do === 'up' ? 'primary' : ''}" ${act('advise', { id: e.id, by: a.by })}>${a.do === 'up' ? 'Subir' : 'Bajar'} a ${M.fmt(a.to)} kg</button>` : ''}</li>`).join('')}</ul></section>` : ''}
      <section><h2>Tus ejercicios</h2><ul class="g-days">${pl.flatMap(d => d.list).map(e => { const h = T.history(ls, e.id), a = h.at(-1); return `<li><button class="link" ${act('data', { id: e.id })}>${esc(e.name)}</button><span>${a ? a.kg ? `${M.fmt(a.kg)} kg` : `${a.reps} ${e.sec ? 's' : 'reps'}` : '–'}</span></li>`; }).join('')}</ul></section>
      <div class="g-line"><span>Mi meta: ${times(G)} por semana</span><div class="g-num"><button ${act('goal', { by: -1 })} aria-label="Bajar la meta">${icon('minus')}</button><button ${act('goal', { by: 1 })} aria-label="Subir la meta">${icon('plus')}</button></div></div>
      <div class="g-foot"><button class="link" ${act('log')}>Historial completo</button></div>`;
  }
  /* una línea con el mejor peso de cada vez; debajo, los mismos datos en texto */
  function chart(h, unit) {
    const p = h.slice(-16), val = x => unit === 'kg' ? x.kg : x.reps, vs = p.map(val), lo = Math.min(...vs), hi = Math.max(...vs), X = i => 14 + i * 292 / Math.max(1, p.length - 1), Y = v => hi === lo ? 60 : 96 - (v - lo) / (hi - lo) * 66;
    return `<svg class="g-chart" viewBox="0 0 320 124" role="img" aria-label="De ${M.fmt(vs[0])} a ${M.fmt(vs.at(-1))} ${unit}"><path class="base" d="M14 106H306"/><polyline points="${p.map((x, i) => `${X(i)},${Y(val(x))}`).join(' ')}"/>${p.map((x, i) => `<circle cx="${X(i)}" cy="${Y(val(x))}" r="4.5"><title>${day(x.date)}: ${M.fmt(val(x))} ${unit}</title></circle>`).join('')}<text x="14" y="${Y(vs[0]) - 11}">${M.fmt(vs[0])}</text><text x="306" y="${Y(vs.at(-1)) - 11}" text-anchor="end">${M.fmt(vs.at(-1))} ${unit}</text><text class="d" x="14" y="121">${day(p[0].date)}</text><text class="d" x="306" y="121" text-anchor="end">${day(p.at(-1).date)}</text></svg>`;
  }
  function dataSheet(id) {
    openEx = null; const e = find('gymex', id), h = T.history(live(), id), a = T.advice(e, logs()), top = Math.max(0, ...h.map(x => x.kg)), unit = top ? 'kg' : e.sec ? 's' : 'reps', m = T.muscle(e);
    show(e.name, h.length ? `${top ? `<p><b class="g-big">${M.fmt(top)} kg</b>tu mejor peso${m ? ` · ${m}` : ''}</p>` : m ? `<p class="mute">${m}</p>` : ''}${h.length > 1 ? chart(h, unit) : '<p class="mute">Con dos entrenamientos ya vas a ver la evolución.</p>'}${a ? `<p class="g-say">${a.text}</p>` : ''}<ul class="g-log">${[...h].reverse().map(x => `<li><p><span>${day(x.date)}</span><span>${x.item.sets.map(M.setText).join(' · ')}</span></p></li>`).join('')}</ul>` : '<p class="mute">Todavía no hiciste este ejercicio.</p>');
  }
  function doneSheet(l, undo) {
    openEx = null; const mon = T.monday(l.date), ls = logs(), ids = new Set(l.items.map(i => i.id)), gs = T.gains(ls, mon).filter(g => ids.has(g.id)), v = T.visits(ls, mon), have = T.byMuscle(T.inWeek(ls, mon), muscleOf), mine = [...new Set(l.items.map(muscleOf).filter(Boolean))].map(m => [m, have[m] || 0]).sort((a, b) => b[1] - a[1]), r = T.streak(ls, goal(), today());
    undoLast = undo;
    show(gs.length ? '¡Te superaste!' : '¡Entrenamiento hecho!', `<p class="g-wow"><b>${T.doneSets(l)}</b>series</p>${gs.length ? `<ul>${gs.map(gainRow).join('')}</ul>` : ''}
      <p class="g-say">${phrase()}</p><p>Fuiste ${times(v)} esta semana${r ? `, con ${weeks(r)} de racha` : ''}.</p>
      ${mine.length ? `<ul class="g-days">${mine.map(([m, n]) => `<li><span>${m}</span><span>${n >= T.GROW ? `<b>${n} series</b>, zona de hipertrofia` : `${n} series, faltan ${T.GROW - n}`}</span></li>`).join('')}</ul>` : ''}
      <div class="btns"><button type="button" class="btn" ${act('week')}>Ver mi semana</button><button type="button" class="link" ${act('undo-finish')}>Deshacer</button></div>`);
  }
  let undoLast = null;

  /* ---------- pantalla ---------- */
  const STATE = ['pendiente', 'hecha', 'no la hice'];
  function setRow(e, s, i, sets) {
    const a = { id: e.id, i }, n = `serie ${i + 1}`;
    return `<div class="g-set ${['', 'ok', 'no'][s.s]}"><button class="g-tick" ${act('mark', a)} aria-label="Serie ${i + 1}: ${STATE[s.s]}">${s.s === 1 ? icon('check') : s.s === 2 ? icon('close') : i + 1}</button>
      <div class="g-num"><button ${act('rep', { ...a, by: -1 })} aria-label="Menos, ${n}">${icon('minus')}</button><output>${s.r}</output><button ${act('rep', { ...a, by: 1 })} aria-label="Más, ${n}">${icon('plus')}</button></div>
      ${e.kg ? `<div class="g-num"><button ${act('kg', { ...a, by: -1 })} aria-label="Bajar peso, ${n}">${icon('minus')}</button><input class="g-kg" data-id="${e.id}" data-i="${i}" inputmode="decimal" enterkeyhint="done" autocomplete="off" maxlength="6" placeholder="kg" value="${M.fmt(M.weight(sets, i))}" aria-label="Kilos, ${n}"><button ${act('kg', { ...a, by: 1 })} aria-label="Subir peso, ${n}">${icon('plus')}</button></div>` : ''}</div>`;
  }
  function card(d, e, ls) {
    const sets = setsOf(d, e), old = M.last(ls, e.id), m = e.media?.[0], tip = sets.some(s => s.s) ? null : T.advice(e, ls);
    return `<article class="g-ex ${e.kg ? '' : 'nokg'}" id="g-${e.id}"><div class="g-h"><button class="g-name" ${act('open', { id: e.id })}><b>${esc(e.name)}</b><span>${M.target(e)}</span></button>
      ${m ? `<button class="g-pic" ${act('open', { id: e.id, pic: 1 })} aria-label="Ver ${esc(e.name)}">${m.p ? `<img src="${m.p}" alt="">` : ''}${m.type.startsWith('video/') ? icon('play') : ''}</button>` : `<label class="g-pic" title="Agregar foto o video">${icon('cam')}${pickInput(e, `Agregar foto o video de ${e.name}`)}</label>`}</div>
      ${e.note ? `<p class="mute">${esc(e.note)}</p>` : ''}${old ? `<p class="mute">${day(old.date)}: ${old.sets.map(M.setText).join(' · ')}</p>` : ''}${tip?.by ? `<button class="link g-tip" ${act('advise', { id: e.id, by: tip.by })}>${tip.do === 'up' ? 'Ya podés subir' : 'Probá bajar'} a ${M.fmt(tip.to)} kg</button>` : ''}
      <div class="g-sets"><div class="g-heads" aria-hidden="true"><span>Serie</span><span>${e.sec ? 'Segundos' : 'Reps'}</span>${e.kg ? '<span>Kg</span>' : ''}</div>${sets.map((s, i) => setRow(e, s, i, sets)).join('')}</div></article>`;
  }
  function bar(d) {
    const s = exs(d).flatMap(e => setsOf(d, e)), n = s.filter(x => x.s === M.DONE).length;
    return `<p>${P.end ? `<button ${act('top')}>Pausa <b class="g-time">${M.clock(P.left())}</b></button>` : P.over ? '¡Dale!' : n ? leftText(d) : `${s.length} series`}</p>${P.end ? `<button class="btn" ${act('pause-stop')}>Parar</button>` : `<button class="btn" ${act('pause', { n: P.last() })} aria-label="Empezar una pausa de ${pauseName(P.last())}">${icon('clock')}${pauseName(P.last())}</button>`}<button class="btn primary" ${act('finish')} ${s.some(x => x.s) ? '' : 'disabled'}>Terminar</button>`;
  }
  function view() {
    prepare(); const d = D(), ds = days(), ls = logs();
    if (!d) return `<div class="empty"><p>Todavía no tenés un plan.</p><div class="btns"><button class="btn primary" ${act('seed')}>Cargar mi plan semanal</button><button class="btn" ${act('day-new')}>Empezar de cero</button></div></div>`;
    let b = null; const wk = screen === 'week';
    const tabs = `${strip()}<nav class="g-tabs" aria-label="Días"><button ${act('week')} ${wk ? 'aria-current="true"' : ''}>Semana</button>${ds.map(x => `<button ${act('tab', { id: x.id })} ${x === d && !wk ? 'aria-current="true"' : ''}>${esc(x.name)}</button>`).join('')}<button class="add" ${act('day-new')} aria-label="Agregar un día">${icon('plus')}</button></nav>`;
    if (wk) return `<div class="gym">${tabs}${P.end || P.over ? timerBox() : ''}${weekView()}</div>`;
    return `<div class="gym">${tabs}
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
      <div class="btns"><label class="btn g-file">${icon('cam')}Agregar foto o video${pickInput(e, 'Agregar foto o video', true)}</label>${e.name ? `<a class="link map" href="https://www.youtube.com/results?search_query=${encodeURIComponent(e.name + ' ejercicio técnica')}" target="_blank" rel="noopener noreferrer">Ver cómo se hace</a><button type="button" class="link" ${act('data', { id: e.id })}>Ver progreso</button>` : ''}</div>
      ${text('Ejercicio', 'name', e.name, 'Sentadilla')}
      <div>${stepper('Series', 'sets', e.reps.length)}${e.reps.map((r, k) => k === 0 || e.vary ? stepper(e.vary ? `${e.sec ? 'Segundos' : 'Reps'}, serie ${k + 1}` : e.sec ? 'Segundos' : 'Repeticiones', 'r' + k, r) : '').join('')}
      ${check('Distintas en cada serie', 'vary', e.vary)}${check('Usa peso', 'kg', e.kg)}${check('Por lado', 'side', e.side)}${check('Se mide en segundos', 'sec', e.sec)}</div>
      ${e.kg ? `<div class="f"><span>Los botones + y − cambian de a</span><div class="g-pick">${[0.5, 1, 1.5, 2.5, 5].map(n => `<button type="button" ${act('step', { by: n })} aria-pressed="${e.step === n}">${M.fmt(n)} kg</button>`).join('')}</div></div>` : ''}
      <div class="f"><span>Músculo</span><div class="g-pick">${T.MUSCLES.map(m => `<button type="button" ${act('muscle', { m })} aria-pressed="${T.muscle(e) === m}">${m}</button>`).join('')}</div></div>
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
  function logSheet(one) {
    openEx = null; const ls = logs().reverse().filter(l => typeof one !== 'string' || l.id === one);
    show('Historial', ls.length ? `<ul class="g-log">${ls.map(l => `<li><p><b>${esc(l.day)}</b><span>${day(l.date)}</span></p>${l.items.map(x => `<p class="mute"><span>${esc(x.name)}</span><span>${x.sets.map(M.setText).join(' · ')}</span></p>`).join('')}<button type="button" class="link late" ${act('log-del', { id: l.id })}>Borrar</button></li>`).join('')}</ul>` : '<p class="mute">Cuando termines un entrenamiento, queda acá.</p>');
  }
  const change = (id, o) => { put('gymex', { id, ...o }); redraw(); exSheet(id); };
  /* un ejercicio que cambia de bloque se acomoda junto a los de ese bloque */
  function regroup(id, block) { put('gymex', { id, block }); const l = exs(D()), e = l.find(x => x.id === id), rest = l.filter(x => x !== e), k = rest.map(x => x.block).lastIndexOf(block); if (k >= 0) { rest.splice(k + 1, 0, e); order('gymex', rest); } }
  const gone = (msg, items, fn) => { const undo = snap(items); fn(); openEx = null; sheet.close(); redraw(); toast(msg, 'Deshacer', undo); };

  const actions = {
    pause: t => P.start(+t.n), 'pause-stop': () => P.stop(), 'pause-add': t => P.add(+t.n), 'pause-set': pauseSheet, 'pause-mode': t => { St.pref('pausaModo', t.k); pauseSheet(); },
    'pause-notify': async () => { await Notification.requestPermission(); pauseSheet(); },
    week: () => { screen = 'week'; back = 0; sheet.close(); render(true); scrollTo(0, 0); }, 'week-go': t => { back = Math.max(0, back + +t.by); render(true); },
    goal: t => { S.data.marks['g|meta'] = { v: Math.min(7, Math.max(1, goal() + +t.by)), t: Date.now() }; redraw(); }, data: t => dataSheet(t.id),
    advise: t => { const e = find('gymex', t.id), undo = snap([['gymex', e.id], ...(D() ? [['gymcur', D().id]] : [])]), base = M.fresh(e, logs()), kgs = base.map((_, i) => { const w = M.weight(base, i); return w == null ? null : Math.max(0, w + +t.by); }); put('gymex', { id: e.id, kgs }); redraw(); toast(`${e.name}: ${M.fmt(Math.max(...kgs))} kg para la próxima.`, 'Deshacer', undo); },
    'undo-finish': () => { sheet.close(); undoLast?.(); undoLast = null; }, 'log-one': t => logSheet(t.id),
    'pause-own': () => { const n = M.parseTime($('#g-own').value); if (n) P.start(n); }, top: () => scrollTo({ top: 0, behavior: 'smooth' }),
    seed: () => { addPlan(M.seed()); redraw(); },
    tab: t => { screen = 'day'; St.pref('gymday', t.id); render(true); scrollTo(0, 0); },
    mark: t => { const e = find('gymex', t.id); touch(D(), e, s => M.mark(s, +t.i)); patch(t.id); },
    rep: t => { const e = find('gymex', t.id); touch(D(), e, s => { s[+t.i].r = Math.max(1, s[+t.i].r + t.by * (e.sec ? 5 : 1)); }); patch(t.id); },
    kg: t => { const e = find('gymex', t.id); touch(D(), e, s => M.bump(s, +t.i, t.by * e.step)); patch(t.id); },
    finish: () => { const d = D(), c = cur(d); if (!c) return; const lid = `${d.id}-${c.s}`, undo = snap([['gymcur', d.id], ['gymlog', lid]]); if (P.end || P.over) P.stop(); finish(d, c); redraw(); scrollTo(0, 0); const l = find('gymlog', lid); if (l && T.doneSets(l)) doneSheet(l, undo); else toast('Entrenamiento guardado.', 'Deshacer', undo); },
    open: t => exSheet(t.id),
    'ex-new': () => { const d = D(), l = exs(d), e = put('gymex', { id: M.id(), day: d.id, n: nextN(l), name: '', block: l.at(-1)?.block || '', reps: [12, 12, 12], vary: false, sec: false, side: false, kg: true, step: 1, note: '', media: [] }); exSheet(e.id); $('[data-g=name]', sheet).focus(); },
    'ex-del': () => gone('Ejercicio eliminado.', [['gymex', openEx]], () => put('gymex', { id: openEx, deleted: true })),
    ed: t => {
      const e = find('gymex', openEx), by = +t.by, lim = n => Math.min(300, Math.max(1, n)), n = by * (e.sec ? 5 : 1); let reps = [...e.reps];
      if (t.k === 'sets') { if (by > 0 && reps.length < 12) reps.push(reps.at(-1)); else if (by < 0 && reps.length > 1) reps.pop(); }
      else if (e.vary) reps[+t.k.slice(1)] = lim(reps[+t.k.slice(1)] + n); else reps = reps.map(r => lim(r + n));
      const d = D(), c = cur(d); if (t.k !== 'sets' && c?.ex[e.id]) put('gymcur', { id: d.id, ex: { ...c.ex, [e.id]: c.ex[e.id].map((s, i) => s.s || !reps[i] ? s : { ...s, r: reps[i] }) } });
      change(e.id, { reps });
    },
    muscle: t => change(openEx, { muscle: T.muscle(find('gymex', openEx)) === t.m ? '' : t.m }),
    step: t => change(openEx, { step: +t.by }),
    block: t => { regroup(openEx, t.b); change(openEx, {}); },
    move: t => { const l = exs(D()), i = l.findIndex(x => x.id === openEx), j = i + +t.by; if (j < 0 || j >= l.length) return; const near = l[j]; [l[i], l[j]] = [l[j], l[i]]; order('gymex', l); change(openEx, { block: near.block }); },
    day: daySheet,
    'day-new': () => { const ds = days(), d = put('gymdays', { id: M.id(), name: `Día ${ds.length + 1}`, note: '', n: nextN(ds) }); St.pref('gymday', d.id); redraw(); daySheet(); },
    'day-del': () => { const d = D(); gone('Día eliminado.', [['gymdays', d.id]], () => put('gymdays', { id: d.id, deleted: true })); },
    'day-move': t => { const ds = days(), i = ds.indexOf(D()), j = i + +t.by, id = ds[i].id; [ds[i], ds[j]] = [ds[j], ds[i]]; order('gymdays', ds); St.pref('gymday', id); redraw(); daySheet(); },
    log: () => logSheet(),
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

  return { view, actions: Object.fromEntries(Object.entries(actions).map(([k, f]) => ['g-' + k, f])), reset() { P.stop(); screen = 'day'; back = 0; urls.forEach(u => u && URL.revokeObjectURL(u)); urls.clear(); openEx = null; ready = false; } };
}
