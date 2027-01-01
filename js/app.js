import * as L from './lib.js';
import * as St from './store.js';
import * as V from './voice.js';
import { createGym } from './gym.js';
const { S } = St;
const { addDays, parseD, uid, cap } = L;

/* ---------- utilidades ---------- */
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const devHour = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && new URLSearchParams(location.search).get('hora');
const hourNow = () => { if (devHour) return Number(devHour); const d = new Date(); return d.getHours() + d.getMinutes() / 60; };
const today = () => L.ymd(new Date());
const hm = h => `${L.pad(Math.floor(h))}:${L.pad(Math.floor(h % 1 * 60))}`;
const dayName = d => L.DOW[parseD(d).getDay()];
const dayNum = d => parseD(d).getDate();
const monthName = d => L.MONTHS[parseD(d).getMonth()];
const longDate = d => `${dayName(d)} ${dayNum(d)} de ${monthName(d)}`;
function relDate(d) {
  const n = L.daysBetween(today(), d);
  if (n === 0) return 'hoy'; if (n === 1) return 'mañana'; if (n === -1) return 'ayer';
  if (n > 1 && n < 7) return 'el ' + dayName(d);
  if (n < 0 && n > -7) return `hace ${-n} días`;
  return `${dayNum(d)} de ${monthName(d).slice(0, 3)}` + (d.slice(0, 4) !== today().slice(0, 4) ? ' ' + d.slice(0, 4) : '');
}
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

const ICONS = {
  hoy: '<path d="M3 18h18M6 14a6 6 0 0 1 12 0M12 3v2M4.2 6.2l1.4 1.4M19.8 6.2l-1.4 1.4"/>',
  agenda: '<rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  habitos: '<circle cx="12" cy="12" r="8.5"/><path d="m8.5 12.2 2.4 2.4 4.6-5"/>',
  casa: '<path d="M4 11 12 4l8 7v9H4zM10 20v-6h4v6"/>',
  plata: '<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M15 12.5h6M3.5 9 15 4l1.5 2"/>',
  notas: '<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>',
  comidas: '<path d="M7 3v7a2.5 2.5 0 0 1-5 0V3M4.5 12.500V21M17 21V3c-3 1.500-4 5-4 9h4"/>',
  fechas: '<path d="M4 11h16v9H4zM3 7.500h18V11H3zM12 7.500V20M12 7.500C9 7.500 7 6.500 7 5s3-2 5 2.500C14 3 17 3.500 17 5s-2 2.500-5 2.500"/>',
  gym: '<path d="M4 9.500v5M7 7v10M17 7v10M20 9.500v5M7 12h10"/>',
  ajustes: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  clock: '<circle cx="12" cy="13" r="7.500"/><path d="M12 9v4l2.500 2M9.500 3h5"/>',
  minus: '<path d="M5 12h14"/>', play: '<path d="M8 5v14l11-7z"/>', cam: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.500"/>',
  mas: '<path d="M5 12h.01M12 12h.01M19 12h.01"/>',
  repeat: '<path d="M4 11a7 7 0 0 1 12-4l3 3M19 5v5h-5M20 13a7 7 0 0 1-12 4l-3-3M5 19v-5h5"/>',
  star: '<path d="m12 3.500 2.600 5.400 5.900.8-4.300 4.100 1 5.900L12 16.900l-5.200 2.800 1-5.900L3.500 9.700l5.900-.8z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', left: '<path d="m14.500 5-7 7 7 7"/>', right: '<path d="m9.500 5 7 7-7 7"/>',
  clip: '<path d="m20 11-8.500 8.500a5 5 0 0 1-7-7L13 4a3.300 3.300 0 0 1 4.700 4.700l-8.400 8.400a1.700 1.700 0 0 1-2.400-2.400L14.500 7"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.500 2h-15zM10 21h4"/>',
  lock: '<rect x="5" y="10.500" width="14" height="10" rx="2.500"/><path d="M8 10.500V8a4 4 0 0 1 8 0v2.500"/>',
  people: '<circle cx="9" cy="8" r="3.500"/><path d="M2.500 20a6.500 6.500 0 0 1 13 0M16 4.800a3.500 3.500 0 0 1 0 6.400M18.500 14.500a6.500 6.500 0 0 1 3 5.500"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>', check: '<path d="m5 12.500 4.500 4.500L19 7.500"/>', pin: '<path d="M9 4h6l-1 6 3 3H7l3-3zM12 13v7"/>'
};
const icon = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]}</svg>`;
/* atributos de un botón con acción; data-fk sirve para devolver el foco después de redibujar */
const act = (a, o = {}) => `data-act="${a}" ${Object.entries(o).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ')} data-fk="${esc(a + Object.values(o).join('|'))}"`;

/* ---------- datos ---------- */
const all = c => S.data[c].filter(x => !x.deleted);
const find = (c, id) => S.data[c].find(x => x.id === id);
const mark = k => S.data.marks[k]?.v;
const people = () => Object.entries(S.data.marks).filter(([k, m]) => k.startsWith('p|') && m.v).map(([k, m]) => ({ id: k.slice(2), name: m.v }));
const personName = id => mark('p|' + id) || '';
const together = () => people().length > 1;
const mine = x => !x.who || x.who === S.data.me; // de los dos o mío
const VERSION = 18; // igual que en sw.js
const commit = () => { St.changed(); render(true); };
function setMark(k, v) { S.data.marks[k] = { v, t: Date.now() }; }
function put(c, item) {
  const old = item.id && find(c, item.id), next = { ...old, ...item, id: item.id || uid(), updated: Date.now() };
  if (!old) { next.created = Date.now(); S.data[c].push(next); } else S.data[c][S.data[c].indexOf(old)] = next;
  return next;
}
/* "Para quién" en tareas y fechas: una persona, los dos o privada. Cambiar entre privada y compartida mueve el dato de archivo. */
const whoSelect = (x, def, label = 'Para quién') => {
  const v = x.id ? (x.priv ? 'priv' : x.who || '') : x.priv ? 'priv' : x.who ?? def;
  return field(label, `<select name="who"><option value="">${together() ? 'Los dos' : 'Toda la casa'}</option>${people().map(p => `<option value="${esc(p.id)}" ${p.id === v ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}<option value="priv" ${v === 'priv' ? 'selected' : ''}>Privado, solo lo veo yo</option></select>`);
};
function putWho(c, old, item, who) {
  const priv = who === 'priv', next = { ...item, priv, who: priv ? '' : who };
  if (old.id && !!old.priv !== priv) { const { id, ...rest } = old; S.data[c][S.data[c].indexOf(find(c, id))] = { id, priv: !!old.priv, deleted: true, updated: Date.now() }; return put(c, { ...rest, ...next }); }
  return put(c, { ...next, id: old.id });
}
function remove(c, id, what) {
  put(c, { id, deleted: true }); commit();
  toast(`${what} se borró.`, 'Deshacer', () => { put(c, { id, deleted: false }); commit(); });
}
const currency = () => mark('s|cur') || '€';
const money = n => `${n < 0 ? '−' : ''}${currency()} ${Math.abs(n).toLocaleString('es-AR', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;

const byWhen = (a, b) => (a.date || '9').localeCompare(b.date || '9') || (a.time || '99').localeCompare(b.time || '99') || (b.star ? 1 : 0) - (a.star ? 1 : 0) || a.created - b.created;
/* lo que vino de un adjunto es un horario, no un pendiente: cuando pasa, no queda atrasado */
const over = t => !!t.from && t.date < today();
const tasksOn = d => all('tasks').filter(t => t.date === d).sort(byWhen);
function toggleTask(id) {
  const t = find('tasks', id);
  if (!t) return;
  if (!t.done) {
    const upd = { id, done: true, doneOn: today() };
    if (t.repeat && t.date) {
      let next = t;
      do next = { ...next, date: L.nextDate(next) }; while (next.date < today());
      const nid = `${id.split('@')[0]}@${next.date}`;
      put('tasks', { ...next, id: nid, done: false, doneOn: '', spawned: '', deleted: false, created: t.created });
      upd.spawned = nid;
    }
    put('tasks', upd);
  } else {
    const s = t.spawned && find('tasks', t.spawned);
    if (s && !s.done) put('tasks', { id: s.id, deleted: true });
    put('tasks', { id, done: false, doneOn: '', spawned: '' });
  }
  commit();
}
const habitDone = (h, d) => !!mark(`h|${h.id}|${d}`);
const choreDone = (c, d) => !!mark(`c|${c.id}|${L.chorePeriod(c, d)}`);
const datesSoon = n => all('dates').map(x => ({ ...x, on: L.occurrence(x, today()) }))
  .filter(x => { const k = L.daysBetween(today(), x.on); return n == null || (k <= n && (k >= 0 || !x.yearly)); }).sort((a, b) => a.on.localeCompare(b.on));

/* ---------- navegación ---------- */
const VIEWS = { hoy: 'Hoy', agenda: 'Agenda', casa: 'Casa', plata: 'Plata', gym: 'Gym', habitos: 'Hábitos', notas: 'Notas', comidas: 'Comidas', fechas: 'Fechas', ajustes: 'Ajustes' };
const UI = { view: location.hash === '#gym' ? 'gym' : 'hoy', week: L.mondayOf(today()), month: today().slice(0, 7), skip: [], pick: null, draft: '', payer: '', fold: { in: true, out: true, own: false }, full: {}, slice: '' };
const EXTRA = ['gym', 'habitos', 'notas', 'comidas', 'fechas', 'ajustes'];
const syncLabel = () => ({ ok: 'Guardado', pending: 'Guardando…', error: 'Sin sincronizar', local: 'Solo en este dispositivo' }[S.state]);
function renderNav() {
  $('#nav').innerHTML = `<div class="brand">Horizonte</div>
    ${Object.entries(VIEWS).map(([k, n]) => `<button ${act('go', { to: k })} class="${EXTRA.includes(k) ? 'wide' : ''}" ${UI.view === k ? 'aria-current="page"' : ''}>${icon(k)}<span>${n}</span>${PRIVATE.includes(k) ? scopeIcon(true) : COMMON.includes(k) ? scopeIcon(false) : ''}</button>`).join('')}
    <button ${act('more')} class="narrow" ${EXTRA.includes(UI.view) ? 'aria-current="page"' : ''}>${icon('mas')}<span>Más</span></button>
    <button ${act('sync')} class="sync wide" data-state="${S.state}"><i></i><span>${syncLabel()}</span></button>`;
}
let pending = false;
function render(force) {
  if (!S.data) return;
  const el = document.activeElement, view = $('#view');
  if (!force && ((view.contains(el) && /INPUT|TEXTAREA/.test(el.tagName)) || view.contains(V.dictating()))) { pending = true; return; }
  pending = false;
  const fk = el?.dataset?.fk;
  renderNav();
  view.innerHTML = { hoy: vToday, agenda: vWeek, habitos: vHabits, plata: vMoney, notas: vNotes, casa: vHome, comidas: vMeals, fechas: vDates, ajustes: vSettings, gym: () => head('Gym') + Gym.view() }[UI.view]();
  view.dataset.view = UI.view;
  if (fk) document.querySelector(`[data-fk="${CSS.escape(fk)}"]`)?.focus({ preventScroll: true });
}
function go(v) { UI.view = v; closeSheet(); render(true); scrollTo(0, 0); }

/* ---------- piezas ---------- */
function taskRow(t, { date = true } = {}) {
  const late = !t.done && !over(t) && t.date && t.date < today();
  const meta = [t.time + (t.time && t.end ? ` a ${t.end}` : ''), date && t.date ? relDate(t.date) : '', t.priv ? 'solo vos' : ''].filter(Boolean).join(', ');
  return `<li class="task ${t.done ? 'done' : ''} ${UI.pick === t.id && UI.view === 'hoy' ? 'picked' : ''}">
    <button class="tick" ${act('tick', { id: t.id })} aria-pressed="${!!t.done}" aria-label="${t.done ? 'Desmarcar' : 'Marcar como hecha'}: ${esc(t.title)}">${icon('check')}</button>
    <button class="task-b" ${act('task', { id: t.id })}><span class="t">${esc(t.title)}</span>
      ${meta || t.repeat ? `<span class="m ${late ? 'late' : ''}">${late ? 'Atrasada, ' : ''}${meta}${t.repeat ? icon('repeat') : ''}</span>` : ''}${t.place ? `<span class="m">${esc(t.place)}</span>` : ''}</button>
    ${t.priv ? scopeIcon(true) : whoPill('tasks', t)}
    ${t.star ? `<span class="star" title="Importante">${icon('star')}<span class="sr">Importante</span></span>` : ''}</li>`;
}
/* de quién es: se toca para asignarla */
function whoPill(c, x) {
  const name = x.who && personName(x.who), free = c === 'tasks' && !x.home && together() ? 'Los dos' : 'Asignar';
  return `<button class="who ${name ? x.who === S.data.me ? 'me' : 'other' : ''}" ${act('assign', { c, id: x.id })} aria-label="${esc(`${x.title}: ${name ? 'le toca a ' + name : 'sin asignar'}. Cambiar`)}"><span>${esc(name || free)}</span></button>`;
}
function choreRow(c, info = '') {
  const done = choreDone(c, today());
  return `<li class="task ${done ? 'done' : ''}"><button class="tick" ${act('chore', { id: c.id })} aria-pressed="${done}" aria-label="${esc(c.title)}">${icon('check')}</button>
    <button class="task-b" ${act('chore-edit', { id: c.id })}><span class="t">${esc(c.title)}</span>${info ? `<span class="m">${info}</span>` : ''}</button>${whoPill('chores', c)}</li>`;
}
const empty = (text, a = '', label = '') => `<div class="empty"><p>${text}</p>${a ? `<button class="btn" ${a}>${label}</button>` : ''}</div>`;
/* de quién es cada cosa: candado para lo privado, dos personas para lo compartido */
const PRIVATE = ['gym', 'habitos', 'notas'], COMMON = ['agenda', 'casa', 'plata', 'comidas', 'fechas'];
const scope = priv => `<span class="scope">${icon(priv ? 'lock' : 'people')}${priv ? 'Solo vos' : 'Compartido'}</span>`;
const scopeIcon = priv => `<span class="scope-i" title="${priv ? 'Solo vos' : 'Compartido'}">${icon(priv ? 'lock' : 'people')}<span class="sr">${priv ? 'Solo vos' : 'Compartido'}</span></span>`;
const head = (title, extra = '') => `<header class="vh"><div class="vh-t"><h1>${title}</h1>${PRIVATE.includes(UI.view) ? scope(true) : COMMON.includes(UI.view) ? scope(false) : ''}</div>${extra}</header>`;
const field = (label, input, hint = '') => `<label class="f"><span>${label}</span>${input}${hint ? `<small>${hint}</small>` : ''}</label>`;

/* ---------- Hoy ---------- */
const clock = () => { const h = hourNow(); return `${Math.floor(h)}:${L.pad(Math.floor(h % 1 * 60 + 1e-6))}`; };
const alertsOn = d => all('alerts').filter(a => mine(a) && L.alertOn(a, d) && !mark(`x|${a.id}|${d}`)).sort((a, b) => (a.time || '').localeCompare(b.time || '') || a.created - b.created);
/* las rutinas de la casa avisan solo los días elegidos, a quien le tocan */
const choreAlerts = d => all('chores').filter(c => c.alert !== false && mine(c) && L.choreOn(c, d) && !choreDone(c, d));
function clockHeader() {
  const t = today(), open = all('tasks').filter(x => mine(x) && !x.done && !over(x) && x.date && x.date <= t), next = open.filter(x => x.date === t && x.time && x.time >= hm(hourNow())).sort(byWhen)[0];
  const line = !open.length ? 'No hay nada pendiente para hoy.' : (open.length === 1 ? 'Queda 1 cosa para hoy.' : `Quedan ${open.length} cosas para hoy.`) + (next ? ` Sigue ${esc(next.title)}, a las ${next.time}.` : '');
  return `<header class="now-h"><p class="clock"><time id="clock">${clock()}</time></p><div><h1>${cap(dayName(t))} <br>${dayNum(t)} de ${monthName(t)}</h1><p>${line}</p></div></header>`;
}
function alertBox() {
  const t = today(), now = hm(hourNow()), list = [...alertsOn(t), ...choreAlerts(t).map(c => ({ ...c, text: c.title, chore: true }))].sort((a, b) => (a.time || '').localeCompare(b.time || '') || a.created - b.created);
  return `<section class="alerts" aria-label="Alertas de hoy">${list.map(a => { const due = a.time && a.time <= now; return `<div class="alert ${due ? 'due' : ''}"><button class="alert-b" ${act(a.chore ? 'chore-edit' : 'alert-edit', { id: a.id })}>${icon(a.chore ? 'casa' : 'bell')}<span><b>${esc(a.text)}</b>${a.time || a.repeat || a.priv || a.chore ? `<small>${[a.time && (due ? 'Era a las ' : 'A las ') + a.time, a.repeat && L.REPEATS[a.repeat].toLowerCase(), a.priv && 'solo vos', a.chore && (a.time ? 'en casa' : 'En casa')].filter(Boolean).join(', ')}</small>` : ''}</span></button><button class="btn" ${act(a.chore ? 'chore' : 'alert-ok', { id: a.id })} aria-label="Listo: ${esc(a.text)}">Listo</button></div>`; }).join('')}
    <button class="link add" ${act('alert-edit')}>${icon('bell')}${list.length ? 'Agregar otra alerta' : 'Agregar una alerta para hoy'}</button></section>`;
}
function captureBox() {
  return `<form class="capture" data-form="capture"><label for="cap" class="sr">Anotar algo</label>
    <input id="cap" name="text" autocomplete="off" enterkeyhint="done" placeholder="Escribí algo: mañana 15hs dentista" value="${esc(UI.draft)}">
    ${V.canDictate ? `<button class="btn cap-mic" type="button" ${act('speak')} aria-label="Decirlo en voz alta" title="Decirlo en voz alta">${icon('mic')}</button>` : ''}<button class="btn primary" type="submit">Anotar</button></form><p class="cap-hint" id="cap-hint" aria-live="polite">${captureHint(UI.draft)}</p>
    <div class="quick">${[['task-new', 'agenda', 'Tarea', { d: today() }], ['alert-edit', 'bell', 'Alerta'], ['move-edit', 'plata', 'Gasto'], ['go', 'casa', 'Súper', { to: 'casa' }]].map(([a, i, n, o]) => `<button ${act(a, { ...o, q: 1 })}>${icon(i)}${n}</button>`).join('')}</div>`;
}
/* "cobré 100 de Juan": la nota es solo el nombre de uno de los dos */
const ownNote = note => { const w = L.norm(note).split(/[^a-z]+/).filter(x => x && x !== 'a'); return !!w.length && w.length < 4 && [...bankNames(), ...people().map(p => p.name)].some(n => { const f = L.norm(n).split(' ')[0]; return f.length > 2 && (w[0].startsWith(f) || (w[0].length > 3 && f.startsWith(w[0]))); }); };
function captureHint(text) {
  const p = L.parseCapture(text, today());
  if (!p) return 'También: «gasté 12 en el súper», «comprar pan», «alerta sacar la basura 21hs».';
  if (p.type === 'alert') return `Alerta <b>${esc(p.text)}</b>, ${relDate(p.date)}` + (p.time ? ` a las ${p.time}` : '') + (p.repeat ? `, ${L.REPEATS[p.repeat].toLowerCase()}` : '') + (p.priv ? '. Solo la ves vos' : '. Compartida');
  if (p.type === 'task') return `${p.date ? 'A la agenda:' : 'Tarea'} <b>${esc(p.title)}</b>` + (p.date ? `, ${relDate(p.date)}` : ', sin fecha') + (p.time ? ` a las ${p.time}` : '') + (p.repeat ? `, ${L.REPEATS[p.repeat].toLowerCase()}` : '') + (p.place ? `, en <b>${esc(p.place)}</b>` : '') + (p.star ? ', importante' : '') + (p.priv ? '. Solo la ves vos' : '. Compartida');
  if ((p.type === 'income' || p.type === 'expense') && ownNote(p.note)) return `Traspaso de <b>${esc(money(p.amount))}</b> entre ustedes. No cuenta como ingreso ni gasto`;
  if (p.type === 'expense') return `Gasto de <b>${esc(money(p.amount))}</b> en ${L.CATS[p.cat].name.toLowerCase()}${p.acct ? `, ${p.acct}` : ''}. Compartido`;
  if (p.type === 'income') return `Ingreso de <b>${esc(money(p.amount))}</b>, ${L.INCOME[p.cat].name.toLowerCase()}${p.acct ? `, ${p.acct}` : ''}. Compartido`;
  if (p.type === 'shopping') return `Lista del súper: <b>${esc(p.items.join(', '))}</b>. Compartida`;
  return 'Nota nueva. Solo la ves vos';
}
function capture(text, spoken) {
  const p = L.parseCapture(text, today()); if (!p) return;
  let msg, c, ids;
  if (p.type === 'task') { const { type, ...t } = p; c = 'tasks'; ids = [put(c, { ...t, who: t.priv ? '' : S.data.me, day: t.date ? dayNum(t.date) : 0, done: false }).id]; msg = p.date ? `Anotado en la agenda para ${relDate(p.date).replace(/^(?=\d)/, 'el ')}${p.time ? ` a las ${p.time}` : ''}.` : 'Tarea anotada, sin fecha.'; }
  else if (p.type === 'alert') { const { type, ...a } = p; c = 'alerts'; ids = [put(c, { ...a, who: '' }).id]; msg = `Alerta anotada para ${relDate(p.date)}.`; }
  else if (p.type === 'shopping') { c = 'shop'; ids = p.items.map(x => put(c, { text: x, done: false }).id); msg = 'Agregado a la lista del súper.'; }
  else if (p.type === 'note') { c = 'notes'; ids = [put(c, { text: p.text }).id]; msg = 'Nota guardada.'; }
  else { c = 'moves'; const own = ownNote(p.note); ids = [put(c, { own, who: S.data.me, kind: p.type === 'expense' ? 'out' : 'in', amount: p.amount, cat: learned(p.type === 'expense' ? 'out' : 'in', p.note) || p.cat, acct: p.acct, note: p.note, date: today() }).id]; msg = `${own ? 'Traspaso' : p.type === 'expense' ? 'Gasto' : 'Ingreso'} de ${money(p.amount)} anotado.`; }
  UI.draft = ''; commit(); if (!spoken) $('#cap')?.focus();
  toast(msg, 'Deshacer', () => { ids.forEach(id => put(c, { id, deleted: true })); commit(); });
}
const MOODS = ['Tormenta', 'Lluvia', 'Nublado', 'Algo de sol', 'Despejado'];
function vToday() {
  const t = today();
  const other = all('tasks').filter(x => !mine(x) && (x.date === t || (!x.done && !over(x) && (!x.date || x.date < t)) || (x.done && x.doneOn === t))).sort((a, b) => !!a.done - !!b.done || byWhen(a, b));
  const list = all('tasks').filter(x => mine(x) && x.date && ((!x.done && !over(x) && x.date <= t) || x.date === t || (x.done && x.doneOn === t))).sort((a, b) => !!a.done - !!b.done || byWhen(a, b));
  const loose = all('tasks').filter(x => mine(x) && !x.date && !x.done).sort(byWhen);
  const habits = all('habits').filter(h => h.days.includes(parseD(t).getDay()));
  const soon = datesSoon(14), shop = all('shop').filter(x => !x.done).length;
  const meals = MEALS.map(([k, n]) => [n, mark(`m|${t}|${k}`)]).filter(x => x[1]);
  const warned = choreAlerts(t), chores = all('chores').filter(c => L.choreDue(c, t) && !warned.some(x => x.id === c.id)); // lo que ya está arriba como alerta no se repite
  const mood = mark(`jm|${t}`);
  return `${clockHeader()}${alertBox()}${captureBox()}${S.data.rec ? '' : `<div class="notice"><p>Todavía no tenés código de recuperación. Sin él, si olvidás tu contraseña no podés entrar en un dispositivo nuevo.</p><button class="btn" ${act('code')}>Crear código</button></div>`}
  <div class="cols"><div>
    <section><div class="sh"><h2>Para hoy</h2>${[...list, ...loose].filter(x => !x.done).length > 1 ? `<button class="link" ${act('pick')}>¿Por dónde empiezo?</button>` : ''}</div>
      ${list.length ? `<ul class="list">${list.map(x => taskRow(x, { date: x.date !== t })).join('')}</ul>` : empty('Día libre por ahora. Lo que anotes para hoy aparece acá.')}</section>
    ${other.length ? `<section><h2>Lo de ${esc(people().filter(p => p.id !== S.data.me).map(p => p.name).join(' y '))}</h2><ul class="list">${other.map(x => taskRow(x, { date: x.date !== t })).join('')}</ul></section>` : ''}
    ${loose.length ? `<section><h2>Sin fecha</h2><ul class="list">${loose.slice(0, 6).map(x => taskRow(x)).join('')}</ul>${loose.length > 6 ? `<button class="link" ${act('go', { to: 'agenda' })}>Ver las ${loose.length}</button>` : ''}</section>` : ''}
  </div><div>
    <section><div class="sh"><h2>Hábitos</h2>${scope(true)}</div>${habits.length ? `<div class="chips">${habits.map(h => `<button class="chip" ${act('habit', { id: h.id, d: t })} aria-pressed="${habitDone(h, t)}">${icon('check')}${esc(h.name)}</button>`).join('')}</div>`
      : all('habits').length ? '<p class="mute">Hoy no te toca ninguno.</p>' : empty('Elegí uno chiquito para arrancar.', act('habit-edit'), 'Crear un hábito')}</section>
    ${chores.length ? `<section><div class="sh"><h2>En casa</h2>${scope(false)}</div><ul class="list">${chores.map(c => choreRow(c, L.choreOn(c, t) || choreDone(c, t) ? '' : `Quedó del ${L.DOW[parseD(L.choreTurn(c, t)).getDay()]}`)).join('')}</ul></section>` : ''}
    ${filesOf(L.mondayOf(t)).length ? `<section><div class="sh"><h2>Adjuntos de la semana</h2>${scope(false)}</div><div class="files">${filesOf(L.mondayOf(t)).map(fileRow).join('')}</div></section>` : ''}
    ${soon.length ? `<section><h2>Se viene</h2><ul class="plain">${soon.slice(0, 5).map(x => `<li><button class="row" ${act('date-edit', { id: x.id })}><span>${esc(x.title)} ${scopeIcon(x.priv)}</span><b class="${x.on < t ? 'late' : ''}">${x.on < t ? 'Venció ' : ''}${relDate(x.on)}</b></button></li>`).join('')}</ul></section>` : ''}
    ${meals.length || shop ? `<section><div class="sh"><h2>Cocina</h2>${scope(false)}</div><ul class="plain">${meals.map(([n, v]) => `<li><button class="row" ${act('go', { to: 'comidas', k: n })}><span>${n}</span><b>${esc(v)}</b></button></li>`).join('')}
      ${shop ? `<li><button class="row" ${act('go', { to: 'casa' })}><span>Lista del súper</span><b>${plural(shop, 'cosa', 'cosas')}</b></button></li>` : ''}</ul></section>` : ''}
    <section><div class="sh"><h2>¿Qué clima tuvo tu día?</h2>${scope(true)}</div>
      <div class="moods" role="group" aria-label="Clima del día">${MOODS.map((m, i) => `<button ${act('mood', { i })} aria-pressed="${mood === i}">${m}</button>`).join('')}</div>
      <textarea rows="2" data-mark="jt|${t}" aria-label="Una línea sobre hoy" placeholder="Una línea sobre hoy">${esc(mark(`jt|${t}`))}</textarea><button class="link" ${act('journal')}>Ver días anteriores</button></section>
  </div></div>`;
}

/* ---------- adjuntos de la semana ---------- */
const FILE_TYPES = { 'image/jpeg': 'imagen', 'image/png': 'imagen', 'image/webp': 'imagen', 'application/pdf': 'PDF' };
const filesOf = week => all('files').filter(f => f.week === week || (f.from && f.from <= addDays(week, 6) && f.to >= week)).sort((a, b) => a.created - b.created);
const fileRow = f => `<button class="file" ${act('file', { id: f.id })}>${icon('clip')}<span>${esc(f.name)}<small>${[FILE_TYPES[f.type], personName(f.by) && 'de ' + esc(personName(f.by))].filter(Boolean).join(', ')}</small></span></button>`;
/* achica las fotos para que suban rápido; de paso se van la ubicación y los demás datos ocultos */
async function shrink(file) {
  const img = await createImageBitmap(file), k = Math.min(1, 2200 / Math.max(img.width, img.height)), c = document.createElement('canvas');
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
  return new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.86));
}
async function pickFile(file) {
  if (!St.hasToken()) return toast('Para adjuntar archivos, primero conectá la app con GitHub en Ajustes.');
  let blob = file;
  if (file.type !== 'application/pdf') { try { blob = await shrink(file); } catch { return toast('No puedo abrir ese archivo. Probá con una foto, una captura o un PDF.'); } }
  if (blob.size > 5e6) return toast('El archivo pesa más de 5 MB. Probá con una captura de pantalla.');
  const week = UI.week;
  openSheet('Adjuntar a la semana', `<p>Semana del ${dayNum(week)} de ${monthName(week)}. Lo van a ver los dos.</p>${field('Nombre', `<input name="name" maxlength="80" value="${esc(file.name.replace(/\.[^.]+$/, ''))}">`)}`, async f => {
    const name = need(f.get('name'), 'Ponele un nombre.');
    const id = await St.uploadFile(await blob.arrayBuffer());
    put('files', { id, week, name, type: blob.type, by: S.data.me }); commit(); toast('Archivo guardado.');
    if (blob.type === 'application/pdf') setTimeout(() => readTimes(id, true));
  });
}
/* lee los horarios del PDF y deja elegir cuáles van a la agenda */
async function readTimes(id, quiet) {
  const f = find('files', id); let ev;
  if (!quiet) toast('Leyendo el PDF…');
  try { const R = await import('./schedule.js'); ev = R.readSchedule(await R.pdfItems(await St.readFile(id)), today()); }
  catch (e) { console.warn(e); if (!quiet) toast('No pude leer ese PDF. Podés abrirlo y pasar los horarios a mano.'); return; }
  if (!ev.length) { if (!quiet) toast('No encontré una planilla con días y fechas. Podés pasar los horarios a mano.'); return; }
  if (quiet && sheet.open) return;
  $('#toast').hidden = true;
  const t = today(), coming = ev.filter(e => e.date >= t).length;
  openSheet('Pasar a la agenda', `<p>Encontré ${plural(ev.length, 'actividad', 'actividades')}, del ${dayNum(ev[0].date)} de ${monthName(ev[0].date)} al ${dayNum(ev[ev.length - 1].date)} de ${monthName(ev[ev.length - 1].date)}. ${coming ? 'Marqué las que todavía no pasaron.' : 'Todas ya pasaron, así que no marqué ninguna.'}</p>
    ${together() ? field('De quién son', `<select name="who">${people().map(p => `<option value="${esc(p.id)}" ${p.id === f.by ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}<option value="">Los dos</option></select>`) : ''}
    <label class="check"><input type="checkbox" id="ev-all" ${coming === ev.length ? 'checked' : ''}> Marcar todas</label>
    <div class="evs">${ev.map((e, i) => `<label class="check"><input type="checkbox" name="ev" value="${i}" ${e.date >= t ? 'checked' : ''}><span><b>${esc(e.title)}</b><small>${cap(dayName(e.date))} ${dayNum(e.date)} de ${monthName(e.date)}${e.time ? `, ${e.time}${e.end ? ' a ' + e.end : ''}` : ', sin horario en el PDF'}</small></span></label>`).join('')}</div>`, d => {
    const chosen = d.getAll('ev').map(i => ev[i]); if (!chosen.length) throw new Error('Marcá al menos una actividad.');
    const who = d.get('who') ?? S.data.me, seen = {}, ids = new Set();
    for (const e of chosen) { // el mismo día siempre usa los mismos identificadores: una versión nueva del PDF reemplaza a la anterior
      seen[e.date] = (seen[e.date] || 0) + 1; const tid = `pdf-${who || 'todos'}-${e.date}-${seen[e.date]}`; ids.add(tid);
      const row = { id: tid, title: e.title, date: e.date, time: e.time, end: e.end, notes: e.notes, repeat: '', star: e.match, priv: false, who, day: dayNum(e.date), from: id, deleted: false };
      const old = find('tasks', tid); put('tasks', old ? row : { ...row, done: false });
    }
    all('tasks').filter(x => x.id.startsWith(`pdf-${who || 'todos'}-`) && seen[x.date] && !ids.has(x.id)).forEach(x => put('tasks', { id: x.id, deleted: true }));
    put('files', { id, from: ev[0].date, to: ev[ev.length - 1].date }); commit();
    toast(`${plural(chosen.length, 'actividad pasada', 'actividades pasadas')} a la agenda.`);
  });
  $('#ev-all').onchange = e => sheet.querySelectorAll('[name=ev]').forEach(c => { c.checked = e.target.checked; });
  $('[type=submit]', sheet).textContent = 'Pasar a la agenda';
}
let fileUrl = null;
async function viewFile(id) {
  const f = find('files', id); if (!f || f.deleted) return;
  openSheet(esc(f.name), '<p class="mute">Abriendo…</p>'); let bytes;
  try { bytes = await St.readFile(id); } catch (e) { return sheet.open && sheetErr(e.message); }
  if (!sheet.open) return;
  const type = FILE_TYPES[f.type] ? f.type : 'application/octet-stream';
  URL.revokeObjectURL(fileUrl); fileUrl = URL.createObjectURL(new Blob([bytes], { type }));
  const ext = { 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf' }[type] || 'jpg', isPdf = type === 'application/pdf';
  const added = () => all('tasks').filter(t => t.from === id).sort(byWhen).map(t => `<li>${cap(dayName(t.date))} ${dayNum(t.date)}${t.time ? ', ' + t.time : ''}: ${esc(t.title)}</li>`).join('');
  openSheet(esc(f.name), `${isPdf ? '' : `<a href="${fileUrl}" target="_blank" rel="noopener"><img class="shot" src="${fileUrl}" alt="${esc(f.name)}"></a>`}
    <div class="btns">${isPdf ? `<a class="btn primary" href="${fileUrl}" target="_blank" rel="noopener">Abrir PDF</a><button type="button" class="btn" ${act('file-read', { id })}>Leer horarios</button>` : ''}<a class="btn" href="${fileUrl}" download="${esc(f.name)}.${ext}">Descargar</a><button type="button" class="btn danger" ${act('file-del', { id })}>Borrar</button></div>
    ${field('Pasar un horario a la agenda', '<input name="text" autocomplete="off" placeholder="lunes 19hs entrenamiento">')}
    ${together() ? field('Para quién', `<select name="who">${people().map(p => `<option value="${esc(p.id)}" ${p.id === f.by ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}<option value="">Los dos</option></select>`) : ''}<ul class="added">${added()}</ul>`, d => {
    const p = L.parseInWeek(d.get('text'), f.week); if (!p) throw new Error('Escribí el día de esa semana y qué es. Por ejemplo: sábado 15:30 partido.');
    put('tasks', { title: p.title, place: p.place || '', date: p.date, time: p.time, repeat: '', star: p.star, priv: false, who: d.get('who') ?? S.data.me, day: dayNum(p.date), done: false, from: id }); commit();
    $('.added', sheet).innerHTML = added(); $('#sheet-err').hidden = true; const i = $('[name=text]', sheet); i.value = ''; i.focus();
    return true;
  });
  $('[type=submit]', sheet).textContent = 'Pasar a la agenda';
}

/* ---------- Agenda ---------- */
function vWeek() {
  const t = today(), days = [...Array(7)].map((_, i) => addDays(UI.week, i)), end = days[6];
  const special = all('dates').map(x => ({ ...x, on: x.yearly ? L.occurrence(x, UI.week) : x.date }));
  const loose = all('tasks').filter(x => !x.date && !x.done).sort(byWhen);
  const late = UI.week <= t && t <= end ? all('tasks').filter(x => !x.done && !over(x) && x.date && x.date < UI.week).sort(byWhen) : [];
  const range = monthName(UI.week) === monthName(end) ? `${dayNum(UI.week)} al ${dayNum(end)} de ${monthName(end)}` : `${dayNum(UI.week)} de ${monthName(UI.week)} al ${dayNum(end)} de ${monthName(end)}`;
  return `${head('Agenda', stepper('week', range, UI.week !== L.mondayOf(t) ? 'Esta semana' : ''))}
    ${late.length ? `<section><h2>Quedó atrasado</h2><ul class="list">${late.map(x => taskRow(x)).join('')}</ul></section>` : ''}
    <div class="files">${filesOf(UI.week).map(fileRow).join('')}<label class="btn">${icon('clip')}Adjuntar imagen o PDF<input type="file" id="attach" class="sr" accept="image/*,application/pdf"></label></div>
    <div class="week">${days.map(d => `<section class="day ${d === t ? 'now' : ''} ${d < t ? 'past' : ''}"><div class="sh"><h2>${cap(dayName(d))} <span>${dayNum(d)}</span></h2><button class="ib" ${act('task-new', { d })} aria-label="Agregar el ${longDate(d)}">${icon('plus')}</button></div>
      ${special.filter(x => x.on === d).map(x => `<button class="special" ${act('date-edit', { id: x.id })}><span>${esc(x.title)}</span>${scopeIcon(x.priv)}</button>`).join('')}
      ${all('alerts').filter(a => a.repeat !== 'daily' && L.alertOn(a, d)).map(a => `<button class="special" ${act('alert-edit', { id: a.id })}>${icon('bell')}<span>${esc(a.text)}${a.time ? ', ' + a.time : ''}</span>${scopeIcon(a.priv)}</button>`).join('')}
      <ul class="list">${tasksOn(d).map(x => taskRow(x, { date: false })).join('')}</ul></section>`).join('')}</div>
    <section><div class="sh"><h2>Sin fecha</h2><button class="ib" ${act('task-new', { d: '' })} aria-label="Agregar tarea sin fecha">${icon('plus')}</button></div>
      ${loose.length ? `<ul class="list">${loose.map(x => taskRow(x)).join('')}</ul>` : '<p class="mute">Lo que quieras hacer algún día va acá.</p>'}</section>`;
}
const stepper = (what, label, back) => `<div class="step"><button class="ib" ${act('step', { what, n: -1 })} aria-label="Anterior">${icon('left')}</button><span>${label}</span><button class="ib" ${act('step', { what, n: 1 })} aria-label="Siguiente">${icon('right')}</button>${back ? `<button class="link" ${act('step', { what, n: 0 })}>${back}</button>` : ''}</div>`;

/* ---------- Hábitos y metas ---------- */
function vHabits() {
  const t = today(), days = [...Array(7)].map((_, i) => addDays(t, i - 6)), hs = all('habits'), gs = all('goals');
  return `${head('Hábitos y metas')}
  <section><div class="sh"><h2>Últimos siete días</h2><button class="btn" ${act('habit-edit')}>Nuevo hábito</button></div>
    ${hs.length ? `<div class="hab"><div class="hab-h" aria-hidden="true"><span></span>${days.map(d => `<span class="${d === t ? 'now' : ''}">${dayName(d).slice(0, 2)}<br>${dayNum(d)}</span>`).join('')}</div>
      ${hs.map(h => { const s = L.streak(h.days, d => habitDone(h, d), t); return `<div class="hab-r"><button class="hab-n" ${act('habit-edit', { id: h.id })}><b>${esc(h.name)}</b><span>${s ? `${plural(s, 'vez seguida', 'veces seguidas')}` : 'Empezá hoy'}</span></button>
        ${days.map(d => `<button class="dot ${h.days.includes(parseD(d).getDay()) ? '' : 'off'}" ${act('habit', { id: h.id, d })} aria-pressed="${habitDone(h, d)}" aria-label="${esc(h.name)}, ${longDate(d)}">${icon('check')}</button>`).join('')}</div>`; }).join('')}</div>`
      : empty('Un hábito es algo que querés repetir: leer, caminar, tomar agua. Elegís los días y vas marcando.')}</section>
  <section><div class="sh"><h2>Metas</h2><button class="btn" ${act('goal-edit')}>Nueva meta</button></div>
    ${gs.length ? `<div class="goals">${gs.map(g => { const p = Math.min(100, g.now / g.target * 100); return `<div class="goal"><button class="goal-t" ${act('goal-edit', { id: g.id })}><b>${esc(g.title)}</b><span>${g.now.toLocaleString('es-AR')} de ${g.target.toLocaleString('es-AR')} ${esc(g.unit)}${g.due ? `, para ${relDate(g.due)}` : ''}${p >= 100 ? '. ¡Lograda!' : ''}</span></button>
      <div class="bar" role="img" aria-label="${Math.round(p)} %"><i style="width:${p}%"></i></div>
      <div class="goal-b"><button class="ib" ${act('goal-add', { id: g.id, n: -1 })} aria-label="Restar">−</button><button class="ib" ${act('goal-add', { id: g.id, n: 1 })} aria-label="Sumar">${icon('plus')}</button></div></div>`; }).join('')}</div>`
      : empty('Una meta tiene un número al que querés llegar: 12 libros, 1.000 de ahorro, 20 clases.')}</section>`;
}

/* ---------- Plata ---------- */
const isRefund = m => m.kind === 'in' && !!L.CATS[m.cat]; // la devolución de un gasto resta en su categoría, no es un ingreso
const cents = n => Math.round(n * 100) / 100;
const NOPAY = 'Sin indicar';
const payOf = m => L.payName(m.acct) || (m.id?.startsWith('ext-') && L.finecoStyle(m.note) ? 'Fineco' : NOPAY);
const noteOf = m => m.id?.startsWith('ext-') ? L.cleanNote(m.note, m.kind) : m.note || '';
/* nombres de los dos tal como figuran en los bancos; si no los cargaron, sirven los de la app */
const bankNames = () => { const xs = L.splitNames(mark('k|@')); return xs.length ? xs : people().map(p => p.name.trim().split(/\s+/)[0]); };
/* lo que se corrige a mano (ownBy) manda; en lo demás, lo cargado de un archivo se reconoce también por el texto, aunque sea de antes */
const ownText = (s, kind) => { const t = L.transferText(s, kind); return L.looksOwn(t) || L.isNamed(t, bankNames()); };
const isOwn = m => {
  if (m.ownBy || !m.id.startsWith('ext-')) return !!m.own;
  if (L.party(m.note, m.kind)) return ownText(m.note, m.kind); // el texto dice de quién es: manda sobre lo guardado
  return ownText(m.note, m.kind) || (!!m.own && !L.staleOwn(m.note));
};
const sideOf = m => isOwn(m) ? 'own' : m.kind === 'out' || isRefund(m) ? 'out' : 'in';
/* lo que un archivo dejó en Otros se vuelve a adivinar; lo elegido a mano (catBy) no se toca */
const vague = m => !m.catBy && m.id.startsWith('ext-') && (!m.cat || m.cat === 'otros' || m.cat === 'i-otros');
const catOf = m => { const side = sideOf(m); if (side === 'own') return 'own'; if (vague(m) && !isRefund(m)) return learned(m.kind, noteOf(m)) || (side === 'out' ? L.guessCat(noteOf(m)) : L.guessIn(m.note)); return side === 'out' ? (L.CATS[m.cat] ? m.cat : 'otros') : L.INCOME[m.cat] ? m.cat : L.guessIn(m.note); };
const catName = (side, id) => side === 'own' ? 'Traspaso' : (side === 'in' ? L.INCOME : L.CATS)[id].name;
const signed = n => `${n < 0 ? '−' : ''}${money(Math.abs(n))}`;
const total = ms => cents(ms.reduce((s, m) => s + (isRefund(m) ? -m.amount : m.amount), 0));
/* categoría aprendida para ese comercio o persona */
const learnKey = (kind, note) => (kind === 'in' ? 'k|+' : 'k|') + L.merchantKey(L.cleanNote(note, kind));
const learned = (kind, note) => { let v = L.merchantKey(note) && mark(learnKey(kind, note)); if (v === 'transporte' && L.guessCat(note) === 'viajes') v = 'viajes'; /* de cuando eran una sola */ return v && (L.CATS[v] || (kind === 'in' && L.INCOME[v])) ? v : ''; };
const catOptions = (list, sel, pre = '') => Object.entries(list).map(([k, c]) => `<option value="${pre}${k}" ${k === sel ? 'selected' : ''}>${c.name}</option>`).join('');
const payNames = sel => [...new Set([...L.PAY, ...all('moves').map(m => L.payName(m.acct)), L.payName(sel)])].filter(Boolean);
const OWNPAY = 'x:own'; // «Traspaso» se elige junto a los modos
const payPick = m => `<fieldset><legend>Modo</legend><div class="seg pick-pay">${[...payNames(m.acct), ...(m.id ? [''] : [])].map(n => `<label><input type="radio" name="acct" value="${esc(n)}" ${(m.id || m.acct) && !(m.id && isOwn(m)) && n === L.payName(m.acct) ? 'checked' : ''}><span>${esc(n || NOPAY)}</span></label>`).join('')}<label><input type="radio" name="acct" value="${OWNPAY}" ${m.id && isOwn(m) ? 'checked' : ''}><span>Traspaso</span></label></div><p class="mute only-own">Plata que pasó entre cuentas de ustedes. No cuenta como ingreso ni como gasto.</p></fieldset>`;
const payOptions = sel => { const names = payNames(sel); return `<option value="">${NOPAY}</option>${names.map(n => `<option ${n === L.payName(sel) ? 'selected' : ''}>${esc(n)}</option>`).join('')}`; };
function periodMoves() {
  const who = together() ? UI.payer : '';
  return all('moves').filter(m => m.date.startsWith(UI.month) && (!who || (who === 'priv' ? m.priv : m.who === who && !m.priv))).sort((a, b) => b.date.localeCompare(a.date) || b.created - a.created);
}
const periodName = () => { const [y, mo] = UI.month.split('-'); return mo ? `${cap(L.MONTHS[mo - 1])} ${y}` : `Todo ${y}`; };
const moveRow = m => `<li><button class="row" ${act('move-edit', { id: m.id })}><span>${esc(noteOf(m) || (m.kind === 'in' ? 'Ingreso' : catName('out', catOf(m))))}${m.priv ? ' ' + scopeIcon(true) : ''}<small>${[(isRefund(m) && !isOwn(m) ? 'Devolución, ' : '') + catName(sideOf(m), catOf(m)), payOf(m) !== NOPAY && esc(payOf(m)), relDate(m.date), together() && !m.priv && esc(personName(m.who))].filter(Boolean).join(', ')}</small></span><b class="${isOwn(m) ? 'own' : m.kind === 'in' ? 'in' : ''}">${m.kind === 'in' ? '+' : '−'}${money(m.amount)}</b></button></li>`;
/* una carpeta que se abre y se cierra, con cada movimiento una sola vez */
function folder(id, name, ms, sum, none, extra = '') {
  const all = UI.full[id], shown = all ? ms : ms.slice(0, 40);
  return `<details class="folder" data-fold="${id}" ${UI.fold[id] ? 'open' : ''}><summary><h2>${name}${icon('right')}<small>${plural(ms.length, 'movimiento', 'movimientos')}</small></h2>${sum}</summary>${extra}
    ${ms.length ? `<ul class="plain">${shown.map(moveRow).join('')}</ul>${ms.length > shown.length ? `<button class="link" ${act('all-moves', { id })}>Ver los ${ms.length}</button>` : ''}` : `<p class="mute">${none}</p>`}</details>`;
}
/* rueda de egresos: cada categoría conserva siempre su color; las que no tienen uno propio van en gris */
const HUES = { super: 1, salidas: 2, transporte: 3, compras: 4, salud: 5, casa: 6, viajes: 7, lujos: 8 };
function wheel(outs) {
  const parts = Object.keys(L.CATS).map(id => ({ id, sum: total(outs.filter(m => catOf(m) === id)) })).filter(p => p.sum > 0).sort((a, b) => b.sum - a.sum), all = parts.reduce((s, p) => s + p.sum, 0);
  if (!all) return '';
  const eur = p => money(cents(p.sum)), pct = p => { const n = p.sum / all * 100; return n < 1 ? 'menos de 1 %' : `${Math.round(n)} %`; }, hue = p => `style="--c:var(--h${HUES[p.id] || 0})"`, on = parts.find(p => p.id === UI.slice), gap = parts.length > 1 ? 0.7 : 0;
  let at = 0;
  // los tramos van en el orden de los colores, para que dos parecidos no queden pegados; la lista va de mayor a menor
  const arcs = [...parts].sort((a, b) => (HUES[a.id] || 9) - (HUES[b.id] || 9)).map(p => { const len = p.sum / all * 100, a = `<circle r="15.9155" cx="21" cy="21" pathLength="100" ${hue(p)} class="${on && on !== p ? 'dim' : ''}" stroke-dasharray="${Math.max(0.3, len - gap).toFixed(2)} 100" stroke-dashoffset="${(-at).toFixed(2)}" ${act('slice', { id: p.id })}><title>${esc(`${L.CATS[p.id].name}: ${pct(p)}, ${eur(p)}`)}</title></circle>`; at += len; return a; }).join('');
  return `<section><h2>En qué se va la plata</h2><p class="mute">Tocá un grupo para ver abajo sus egresos.</p><div class="wheel"><div class="wheel-c"><svg viewBox="0 0 42 42" aria-hidden="true">${arcs}</svg><p>${on ? `<span>${L.CATS[on.id].name}</span><b class="amt">${eur(on)}</b>` : `<span>Salió</span><b class="amt">${money(cents(all))}</b>`}</p></div>
    <ul>${parts.map(p => `<li><button ${act('slice', { id: p.id })} aria-pressed="${on === p}"><i ${hue(p)}></i><span>${L.CATS[p.id].name}</span><b>${pct(p)}</b></button></li>`).join('')}</ul></div></section>`;
}
function vMoney() {
  const ms = periodMoves(), ins = ms.filter(m => sideOf(m) === 'in'), outs = ms.filter(m => sideOf(m) === 'out'), owns = ms.filter(isOwn), inn = total(ins), out = total(outs), yearly = UI.month.length === 4;
  const group = UI.slice && total(outs.filter(m => catOf(m) === UI.slice)) > 0 ? outs.filter(m => catOf(m) === UI.slice) : []; // el grupo elegido en la rueda
  const caps = yearly || (together() && UI.payer) ? [] : Object.keys(L.CATS).filter(k => mark(`b|${k}`)).map(k => ({ name: L.CATS[k].name, cap: mark(`b|${k}`), sum: total(outs.filter(m => catOf(m) === k)) }));
  return `${head('Plata', stepper('month', periodName(), UI.month !== today().slice(0, 7) ? 'Este mes' : '') + `<button class="link" ${act('span')}>${yearly ? 'Ver por mes' : 'Ver el año'}</button>`)}
  <div class="sums"><div class="big"><span>${inn - out < 0 ? 'Se pasaron por' : 'Queda'}</span><b>${money(Math.abs(cents(inn - out)))}</b></div><div><span>Entró</span><b>${money(inn)}</b></div><div><span>Salió</span><b>${money(out)}</b></div></div>
  <div class="btns tools"><button class="btn primary" ${act('move-edit')}>Anotar movimiento</button><label class="btn">${icon('clip')}Cargar extracto<input type="file" id="statement" class="sr" accept=".pdf,.csv,.xlsx,.xls,application/pdf,text/csv"></label><button class="btn" ${act('budget')}>Presupuesto</button>
    ${together() ? `<select id="payer" aria-label="De quién">${[['', 'De todos'], ...people().map(p => [p.id, 'De ' + p.name]), ['priv', 'Solo lo privado mío']].map(([v, n]) => `<option value="${esc(v)}" ${v === UI.payer ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>` : ''}</div>
  ${caps.length ? `<section><h2>Presupuesto del mes</h2><ul class="plain caps">${caps.map(c => `<li class="row"><span>${c.name}${c.sum > c.cap ? `<small class="late">Se pasaron por ${money(cents(c.sum - c.cap))}</small>` : ''}</span><b class="${c.sum > c.cap ? 'late' : ''}">${money(Math.max(0, c.sum))} de ${money(c.cap)}</b></li>`).join('')}</ul></section>` : ''}
  ${mark('k|@') ? '' : `<div class="notice"><p>Para reconocer los traspasos, escriban el nombre y apellido de los dos como figuran en el banco. Lo que manden o reciban otras personas va a contar siempre como ingreso o egreso.</p><button class="btn" ${act('bank-names')}>Escribir los nombres</button></div>`}
  ${wheel(outs)}
  ${ms.length ? '<p class="mute fold-tip">Tocá cualquier movimiento para editarlo o borrarlo.</p>' : ''}
  <div class="cols even">${folder('in', 'Ingresos', ins, `<b class="in">${money(inn)}</b>`, 'No hay ingresos anotados en este período.')}${folder('out', group.length ? `Egresos: ${L.CATS[UI.slice].name}` : 'Egresos', group.length ? group : outs, `<b>${signed(group.length ? total(group) : out)}</b>`, 'No hay egresos anotados en este período.', group.length ? `<button class="btn all-out" ${act('slice', { id: UI.slice })}>Ver todos los egresos</button>` : '')}</div>
  ${owns.length ? folder('own', 'Traspasos entre ustedes', owns, '<span class="mute">No cuentan</span>', '') : ''}`;
}
/* número fijo para cada movimiento, así cargar dos veces el mismo extracto no lo duplica */
function hash(s) { let a = 0xdeadbeef, b = 0x41c6ce57; for (const ch of s) { const c = ch.codePointAt(0); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } return (a >>> 0).toString(36) + (b >>> 0).toString(36); }
async function loadStatement(file) {
  toast('Leyendo el extracto…');
  let r, B; try { B = await import('./bank.js'); r = await B.readStatement(file); } catch (e) { console.warn(e); return toast(/\.xls|Excel/.test(e.message) ? e.message : 'No pude leer ese archivo. Probá bajarlo del banco en CSV o Excel.'); }
  $('#toast').hidden = true;
  if (!r.moves.length) return toast('No encontré movimientos con fecha e importe. Probá bajarlo del banco en CSV o Excel.');
  const seen = {}, mine = S.data.moves.filter(m => !m.deleted);
  const loaded = new Set(S.data.moves.map(m => m.id)), used = new Set(), stamped = r.moves.sort((a, b) => a.date.localeCompare(b.date)).map(m => {
    const base = [m.acct || r.acct, m.date, m.amount, m.kind, L.merchantKey(m.note)].join('|'); seen[base] = (seen[base] || 0) + 1;
    // si ya se había cargado cuando la app no reconocía el banco (o lo confundía), es el mismo movimiento
    const idFor = acct => 'ext-' + hash([acct, ...base.split('|').slice(1), seen[base]].join('|')), own = m.acct || r.acct;
    return { ...m, id: [own, '', ...L.PAY].map(idFor).find(id => loaded.has(id)) || idFor(own) };
  }), ids = new Set(stamped.map(m => m.id));
  // el mismo movimiento puede estar anotado a mano o venir de otro archivo con otro texto; cada uno se empareja una sola vez
  const twin = m => {
    const acct = L.payName(m.acct || r.acct), t = mine.find(x => !used.has(x.id) && !ids.has(x.id) && x.amount === m.amount && x.kind === m.kind && Math.abs(L.daysBetween(x.date, m.date)) <= 2
      && (x.id.startsWith('ext-') ? L.payName(x.acct) === acct && L.merchantKey(L.cleanNote(x.note, x.kind)) !== L.merchantKey(L.cleanNote(m.note, m.kind)) : !x.acct || !acct || L.payName(x.acct) === acct));
    if (t) used.add(t.id); return t;
  };
  const ms = stamped.map(m => {
    const id = m.id, known = learned(m.kind, m.note);
    if (known && !m.sure && !isRefund(m)) m.cat = known;
    m.own = m.own || L.isNamed(L.transferText(m.detail, m.kind), bankNames()) || mark(learnKey(m.kind, m.note)) === 'own';
    // lo cargado antes sin categoría de ingreso se puede completar volviendo a cargar el archivo
    const old = mine.find(x => x.id === id), fill = !!old && !old.ownBy && m.sure && m.kind === 'in' && old.kind === 'in' && !old.cat;
    if (fill) return { ...m, id, fill, info: 'Ya está cargado, se le agrega la categoría' };
    if (old?.ownBy) { m.own = !!old.own; m.hand = true; } // lo elegido a mano se respeta aunque se vuelva a cargar
    const dup = old ? 'Ya está cargado' : S.data.moves.some(x => x.id === id) ? 'Ya lo habías cargado y lo borraste o cambiaste' : (t => t ? `Parece repetido de «${t.note || 'sin detalle'}», ${relDate(t.date)}` : '')(twin(m));
    return { ...m, id, dup, acct: m.acct || r.acct };
  });
  // si una punta es traspaso, la otra también, aunque su texto no lo diga; vale para lo ya cargado
  const pairs = [], stored = mine.filter(x => x.id.startsWith('ext-') && !ms.some(m => m.id === x.id)).map(x => ({ ...x, own: isOwn(x) })), every = [...ms.filter(m => !m.dup && !m.fill).map(m => Object.assign(m, { who: S.data.me })), ...stored];
  for (const m of every.filter(x => x.own)) { const o = L.otherEnd(m, every); if (o && !o.own && !o.ownBy && !o.hand && !L.party(o.note, o.kind)) { o.own = true; if (stored.includes(o)) pairs.push(o.id); } }
  const tot = k => money(cents(ms.filter(m => m.kind === k).reduce((s, m) => s + m.amount, 0)));
  // o: gasto, i: ingreso, r: devolución de un gasto
  const opts = m => { const g = (n, h) => `<optgroup label="${n}">${h}</optgroup>`, out = g('Gasto', catOptions(L.CATS, m.kind === 'out' && m.cat, 'o:')), inn = g('Ingreso', catOptions(L.INCOME, m.kind === 'in' && m.cat, 'i:')), back = g('Devolución de un gasto', catOptions(L.CATS, m.kind === 'in' && m.cat, 'r:')), own = g('No cuenta', `<option value="x:own" ${m.own ? 'selected' : ''}>Traspaso entre ustedes</option>`); return (m.kind === 'out' ? out + inn : inn + back + (r.unsure ? out : '')) + own; };
  openSheet('Revisá el extracto', `<p>${plural(ms.length, 'movimiento', 'movimientos')}: salió ${tot('out')} y entró ${tot('in')}. Compará esos totales con los del banco y corregí las categorías que hagan falta.${ms.some(m => m.own) ? ' Los traspasos entre ustedes no van a contar.' : ''}</p>
    ${r.unsure ? '<p class="late">El archivo no aclara qué es gasto y qué es ingreso. Revisalos uno por uno.</p>' : ''}
    ${r.acct ? `<p>Reconocí el banco: <b>${esc(r.acct)}</b>. Si no es ese, cambialo acá abajo.</p>` : ms.every(m => m.acct) ? '' : '<p class="late">No pude reconocer el banco. Elegilo en «Modo».</p>'}
    <div class="two">${field('Modo', `<select name="acct">${payOptions(r.acct)}</select>`)}${whoSelect({}, S.data.me, 'De quién')}</div>
    <div class="evs">${ms.map((m, i) => `<div class="mv"><label class="check"><input type="checkbox" name="mv" value="${i}" ${m.dup ? '' : 'checked'}><span><b>${esc(L.cleanNote(m.note, m.kind) || 'Sin detalle')}</b><small>${relDate(m.date)}${m.acct ? ', ' + esc(L.payName(m.acct)) : ''}${m.dup || m.info ? '. ' + (m.dup || m.info) : m.own ? '. Traspaso' : ''}</small></span></label>
      <div><b class="${m.kind === 'in' ? 'in' : ''}">${m.kind === 'in' ? '+' : '−'}${money(m.amount)}</b><select name="c${i}" aria-label="Categoría de ${esc(m.note)}">${opts(m)}</select></div></div>`).join('')}</div>`, f => {
    const pick = f.getAll('mv').map(Number); if (!pick.length) throw new Error('Marcá al menos un movimiento.');
    const who = f.get('who'), acct = f.get('acct').trim();
    for (const i of pick) {
      const m = ms[i], [how, c] = f.get('c' + i).split(':'), own = how === 'x', kind = own ? m.kind : how === 'o' ? 'out' : 'in';
      if (own) { if (!m.own && L.merchantKey(m.note)) setMark(learnKey(kind, m.note), 'own'); }
      else if (L.merchantKey(m.note) && (m.sure ? how !== 'r' : c !== m.cat)) setMark(learnKey(kind, m.note), c); // aprendo la categoría de ese comercio o persona
      if (m.fill) { put('moves', { id: m.id, kind, own, ...(own ? {} : { cat: c }) }); continue; }
      put('moves', { id: m.id, kind, amount: m.amount, note: L.cleanNote(m.note, m.kind), catBy: !own && (m.sure || c !== m.cat), date: m.date, own, ownBy: !!m.hand || own !== !!m.own, cat: own ? '' : c, acct: L.payName(m.acct && m.acct !== r.acct ? m.acct : acct), who: who === 'priv' ? '' : who, priv: who === 'priv', deleted: false });
    }
    pairs.forEach(id => put('moves', { id, own: true }));
    UI.month = ms[pick[pick.length - 1]].date.slice(0, 7); commit(); toast(`${plural(pick.length, 'movimiento cargado', 'movimientos cargados')}.`);
  });
  $('[type=submit]', sheet).textContent = 'Cargar';
}

/* ---------- Casa y notas ---------- */
function vHome() {
  const t = today(), todo = all('tasks').filter(x => x.home && (!x.done || x.doneOn === t)).sort((a, b) => !!a.done - !!b.done || byWhen(a, b));
  const first = c => Math.min(...L.choreDays(c).map(d => (d + 6) % 7));
  const group = f => {
    const cs = all('chores').filter(c => (L.choreDays(c).length === 7) === (f === 'daily')).sort((a, b) => first(a) - first(b) || a.created - b.created);
    return cs.length ? `<h3>${f === 'daily' ? 'Todos los días' : 'Algunos días'} <span>${cs.filter(c => choreDone(c, t)).length} de ${cs.length}</span></h3><ul class="list">${cs.map(c => choreRow(c, [f === 'weekly' && L.daysText(L.choreDays(c)), c.time && 'a las ' + c.time].filter(Boolean).join(', '))).join('')}</ul>` : '';
  };
  return `${head('Casa')}<div class="cols"><div>
    <section><div class="sh"><h2>Limpieza y rutina</h2><button class="btn" ${act('chore-edit')}>Agregar</button></div>
      ${group('daily') + group('weekly') || empty('Lo que se repite en la casa: lavar los platos todos los días, los baños los sábados. Se desmarca solo cuando vuelve a tocar.')}</section>
    <section><div class="sh"><h2>Cosas para hacer</h2></div>
      <form class="inline" data-form="home"><input name="text" id="home-in" autocomplete="off" aria-label="Agregar algo para hacer en casa" placeholder="Arreglar la canilla el sábado"><button class="btn primary">Agregar</button></form>
      ${todo.length ? `<ul class="list">${todo.map(x => taskRow(x)).join('')}</ul>` : '<p class="mute">Nada pendiente en la casa.</p>'}</section></div>
    ${shopSection()}</div>`;
}
function shopSection() {
  const shop = all('shop').sort((a, b) => !!a.done - !!b.done || a.created - b.created);
  return `<section><h2>Lista del súper</h2>
    <form class="inline" data-form="shop"><input name="text" id="shop-in" autocomplete="off" aria-label="Agregar a la lista del súper" placeholder="Leche, pan, huevos"><button class="btn primary">Agregar</button></form>
    ${shop.length ? `<ul class="list">${shop.map(x => `<li class="task ${x.done ? 'done' : ''}"><button class="tick" ${act('shop', { id: x.id })} aria-pressed="${!!x.done}" aria-label="${esc(x.text)}">${icon('check')}</button><button class="task-b" ${act('shop', { id: x.id, on: 't' })} tabindex="-1"><span class="t">${esc(x.text)}</span></button></li>`).join('')}</ul>
      ${shop.some(x => x.done) ? `<div class="btns"><button class="btn" ${act('shop-store')}>Guardar lo comprado en casa</button><button class="link" ${act('shop-clear')}>Solo sacarlo de la lista</button></div>` : ''}` : '<p class="mute">La lista está vacía.</p>'}</section>`;
}
function vNotes() {
  const notes = all('notes').sort((a, b) => !!b.pin - !!a.pin || b.updated - a.updated);
  return `${head('Notas', `<button class="btn primary" ${act('note-edit')}>Nueva nota</button>`)}
    ${notes.length ? `<div class="notes">${notes.map(n => `<button class="note" ${act('note-edit', { id: n.id })}>${n.pin ? `<span class="pin">${icon('pin')}<span class="sr">Fijada</span></span>` : ''}<span>${esc(n.text)}</span></button>`).join('')}</div>` : empty('Ideas, datos para no olvidar, lo que te dijeron. Todo queda cifrado.')}`;
}

/* ---------- Comidas ---------- */
const MEALS = [['a', 'Almuerzo'], ['c', 'Cena']];
function vMeals() {
  const t = today(), days = [...Array(7)].map((_, i) => addDays(UI.week, i)), pantry = all('pantry'), dishes = all('dishes');
  const prev = days.some(d => MEALS.some(([k]) => mark(`m|${addDays(d, -7)}|${k}`))), any = days.some(d => MEALS.some(([k]) => mark(`m|${d}|${k}`)));
  const ideas = L.dishIdeas(dishes, pantry), shown = UI.allIdeas ? ideas : ideas.slice(0, 6);
  const usual = {}; Object.entries(S.data.marks).forEach(([k, m]) => { if (k.startsWith('m|') && m.v && !dishes.some(d => L.norm(d.name) === L.norm(m.v))) usual[m.v] = (usual[m.v] || 0) + 1; });
  const often = Object.keys(usual).sort((a, b) => usual[b] - usual[a]).slice(0, 5);
  const shelf = (place, name, hint) => `<section class="panel"><h2>${name}</h2><form class="inline" data-form="pantry" data-place="${place}"><input name="text" id="pan-${place}" autocomplete="off" aria-label="Agregar a ${name.toLowerCase()}" placeholder="${hint}"><button class="btn primary">Agregar</button></form>
    ${pantry.some(p => p.place === place) ? `<div class="chips">${pantry.filter(p => p.place === place).sort((a, b) => a.text.localeCompare(b.text)).map(p => `<button class="chip stock" ${act('used', { id: p.id })} title="Se terminó">${esc(p.text)}${icon('close')}<span class="sr">, se terminó</span></button>`).join('')}</div>` : '<p class="mute">Nada anotado todavía.</p>'}</section>`;
  return `${head('Comidas', stepper('week', `Semana del ${dayNum(UI.week)} de ${monthName(UI.week)}`, UI.week !== L.mondayOf(t) ? 'Esta semana' : ''))}
    <section><div class="sh"><h2>¿Qué cocinamos?</h2><button class="btn" ${act('dish-edit')}>Agregar plato</button></div>
      ${ideas.length ? `<div class="dishes">${shown.map(({ dish, have, missing }) => `<article class="dish ${missing.length ? '' : 'ready'}"><button class="dish-t" ${act('dish-edit', { id: dish.id })}><b>${esc(dish.name)}</b>
        <span>${!dish.ing.length ? 'Sin ingredientes cargados' : !missing.length ? 'Tienen todo' : `${have.length ? `Hay ${esc(have.join(', ').toLowerCase())}. ` : ''}Falta ${esc(missing.join(', ').toLowerCase())}`}</span></button>
        <div class="btns"><button class="btn" ${act('dish-plan', { id: dish.id })}>Poner en el menú</button>${missing.length ? `<button class="btn" ${act('dish-buy', { id: dish.id })}>Comprar lo que falta</button>` : ''}</div></article>`).join('')}</div>${ideas.length > shown.length ? `<button class="link" ${act('all-ideas')}>Ver los ${ideas.length} platos</button>` : ''}`
        : empty('Carguen los platos que suelen comer con sus ingredientes. La app los ordena según lo que haya en casa y les dice qué falta.', act('dish-edit'), 'Cargar el primer plato')}
      ${often.length ? `<div class="often"><span class="mute">Ya los pusieron en el menú:</span>${often.map(n => `<button class="chip" ${act('dish-edit', { name: n })}>${icon('plus')}${esc(n)}</button>`).join('')}</div>` : ''}</section>
    <div class="cols even">${shelf('heladera', 'Heladera', 'Huevos, queso, pollo')}${shelf('despensa', 'Despensa', 'Arroz, fideos, atún')}</div>
    <section class="panel"><div class="sh"><h2>Menú de la semana</h2>${prev && !any ? `<button class="link" ${act('meals-copy')}>Repetir el de la semana pasada</button>` : ''}</div>
    <div class="meals"><div class="meal meal-h" aria-hidden="true"><span></span>${MEALS.map(m => `<span>${m[1]}</span>`).join('')}</div>${days.map(d => `<div class="meal ${d === t ? 'now' : ''}"><b>${cap(dayName(d))} ${dayNum(d)}</b>${MEALS.map(([k, n]) => `<input data-mark="m|${d}|${k}" value="${esc(mark(`m|${d}|${k}`))}" placeholder="${n}" aria-label="${n} del ${longDate(d)}" list="dish-names">`).join('')}</div>`).join('')}</div>
    <datalist id="dish-names">${dishes.map(d => `<option value="${esc(d.name)}">`).join('')}</datalist></section>`;
}
const editDish = (d = {}) => openSheet(d.id ? 'Editar plato' : 'Nuevo plato', `${field('Plato', `<input name="name" value="${esc(d.name)}" maxlength="80" placeholder="Tortilla de papas">`)}
  ${field('Ingredientes', `<textarea name="ing" rows="4" placeholder="Huevos, papas, cebolla">${esc((d.ing || []).join(', '))}</textarea>`, 'Separados por comas. No hace falta poner sal, aceite ni lo que siempre hay.')}`, f => {
  put('dishes', { id: d.id, name: need(f.get('name'), 'Ponele un nombre.'), ing: L.splitItems(f.get('ing')) }); commit();
}, delBtn('dishes', d.id, 'El plato'));
function planDish(id) {
  const d = find('dishes', id), from = today(), days = [...Array(10)].map((_, i) => addDays(from, i));
  const free = days.flatMap(x => MEALS.map(([k]) => [x, k])).find(([x, k]) => !mark(`m|${x}|${k}`)) || [from, 'c'];
  openSheet(esc(d.name), `<div class="two">${field('Día', `<select name="d">${days.map(x => `<option value="${x}" ${x === free[0] ? 'selected' : ''}>${cap(dayName(x))} ${dayNum(x)}</option>`).join('')}</select>`)}${field('Comida', `<select name="k">${MEALS.map(([k, n]) => `<option value="${k}" ${k === free[1] ? 'selected' : ''}>${n}</option>`).join('')}</select>`)}</div>`, f => {
    setMark(`m|${f.get('d')}|${f.get('k')}`, d.name); commit(); toast(`${d.name}, ${relDate(f.get('d'))}.`);
  });
}
function addToShop(items) {
  const has = all('shop').filter(x => !x.done), ids = items.filter(i => !has.some(h => L.norm(h.text) === L.norm(i))).map(x => put('shop', { text: x, done: false }).id);
  commit(); return ids.length;
}
function addToPantry(items, place) {
  for (const text of items) if (!all('pantry').some(p => L.norm(p.text) === L.norm(text))) put('pantry', { text, place: place || (L.isCold(text) ? 'heladera' : 'despensa') });
}

/* ---------- Fechas ---------- */
function vDates() {
  const t = today(), ds = datesSoon();
  return `${head('Fechas importantes', `<button class="btn primary" ${act('date-edit')}>Nueva fecha</button>`)}
    ${ds.length ? `<ul class="plain dates">${ds.map(x => { const n = L.daysBetween(t, x.on); return `<li><button class="row" ${act('date-edit', { id: x.id })}><span>${esc(x.title)} ${scopeIcon(x.priv)}<small>${cap(longDate(x.on))}${x.on.slice(0, 4) !== t.slice(0, 4) ? ' de ' + x.on.slice(0, 4) : ''}${x.yearly ? ', todos los años' : ''}</small></span><b class="${n < 0 ? 'late' : ''}">${n < 0 ? 'Venció' : n === 0 ? 'Hoy' : n === 1 ? 'Mañana' : `Faltan ${n} días`}</b></button></li>`; }).join('')}</ul>`
      : empty('Cumpleaños, el vencimiento del pasaporte, la renovación del alquiler. Dos semanas antes aparecen en Hoy.')}`;
}

/* ---------- Ajustes ---------- */
function vSettings() {
  const r = St.repo();
  return `${head('Ajustes')}<div class="set">
  <section><h2>Vos</h2>${field('Tu nombre', `<input data-mark="s|name" value="${esc(mark('s|name'))}" maxlength="40">`)}
    ${field('Moneda', `<select data-mark="s|cur">${['€', '$', 'US$', '£'].map(c => `<option ${c === currency() ? 'selected' : ''}>${c}</option>`).join('')}</select>`)}
    ${field('Apariencia', `<select id="theme">${[['', 'Como el dispositivo'], ['light', 'Clara'], ['dark', 'Oscura']].map(([v, n]) => `<option value="${v}" ${(St.pref('theme') || '') === v ? 'selected' : ''}>${n}</option>`).join('')}</select>`)}</section>
  <section><h2>Tu pareja</h2><p>${together() ? `Comparten la casa: ${esc(people().map(p => p.name).join(' y '))}.` : 'Todavía estás en modo individual.'}</p>
    <p class="mute">Se comparten el calendario, las alertas, las fechas, la casa, el súper, las comidas y la plata. El gym, las notas, el diario, los hábitos y las metas son solo tuyos. Una tarea, fecha o movimiento marcado como privado tampoco se comparte.</p>
    <div class="btns"><button class="btn" ${act('invite')}>${together() ? 'Hacer otra invitación' : 'Invitar a tu pareja'}</button></div></section>
  <section><h2>Traspasos entre ustedes</h2>${field('Sus nombres como figuran en los bancos', `<input data-mark="k|@" value="${esc(mark('k|@'))}" maxlength="200" placeholder="Ana Pérez, Juan Gómez">`, 'Nombre y apellido de cada uno, separados por una coma. Los movimientos a esos nombres no cuentan como ingreso ni gasto.')}</section>
  <section><h2>Sincronización</h2><p>${St.hasToken() ? `Conectada a ${esc(r.owner)}/${esc(r.repo)}. ` : ''}${syncLabel()}.${S.msg ? ` <span class="late">${esc(S.msg)}</span>` : ''}</p>
    <div class="btns">${St.hasToken() ? `<button class="btn" ${act('sync')}>Sincronizar ahora</button>` : ''}<button class="btn" ${act('token')}>${St.hasToken() ? 'Cambiar token' : 'Conectar con GitHub'}</button></div></section>
  <section><h2>Seguridad</h2><p class="mute">Con el código de recuperación podés elegir otra contraseña si te olvidás la tuya.</p><div class="btns"><button class="btn" ${act('code')}>${S.data.rec ? 'Ver mi código de recuperación' : 'Crear código de recuperación'}</button><button class="btn" ${act('pw')}>Cambiar contraseña</button><button class="btn" ${act('lock')}>Bloquear ahora</button><button class="btn danger" ${act('disconnect')}>Desconectar este dispositivo</button></div></section>
  <section><h2>Dictado</h2><p class="mute">${V.canDictate ? 'Tocá el micrófono de cualquier cuadro de texto y hablá. El de Hoy además lo guarda donde corresponde. El navegador puede mandar el audio a Google, Apple o Microsoft para convertirlo en texto; esta app no lo guarda.' : 'Este navegador no permite dictar desde la página. Probá con Chrome, o usá el micrófono del teclado del celular.'}</p></section>
  <section><h2>Versión de la app</h2><p>${VERSION}. <span class="mute">Se actualiza sola.</span></p></section>
  <section><h2>Copia de seguridad</h2><p class="mute">El archivo se descarga sin cifrar: guardalo en un lugar privado.</p><div class="btns"><button class="btn" ${act('export')}>Descargar copia</button><label class="btn">Recuperar una copia<input type="file" id="import" accept="application/json,.json" class="sr"></label></div></section></div>`;
}

/* ---------- ventanas ---------- */
const sheet = $('#sheet');
let onSubmit = null;
function openSheet(title, body, submit, foot = '') {
  onSubmit = submit;
  sheet.innerHTML = `<form method="dialog" class="sheet-f"><div class="sheet-h"><h2>${title}</h2><button type="button" class="ib" data-act="close" aria-label="Cerrar">${icon('close')}</button></div>
    <div class="sheet-b">${body}<p class="err" id="sheet-err" role="alert" hidden></p></div>${submit || foot ? `<div class="sheet-x">${foot}${submit ? '<button class="btn primary" type="submit">Guardar</button>' : ''}</div>` : ''}</form>`;
  if (!sheet.open) sheet.showModal();
  $('input:not([type=radio]):not([type=checkbox]),textarea', sheet)?.focus();
}
function closeSheet() { if (sheet.open) sheet.close(); onSubmit = null; }
const sheetErr = m => { const e = $('#sheet-err'); e.hidden = false; e.textContent = m; };
const delBtn = (c, id, what) => id ? `<button type="button" class="btn danger" data-act="del" data-c="${c}" data-id="${esc(id)}" data-what="${what}">Borrar</button>` : '';
sheet.addEventListener('submit', async e => {
  e.preventDefault(); if (!onSubmit) return;
  const btn = $('[type=submit]', sheet); btn.disabled = true;
  try { const keep = await onSubmit(new FormData(e.target), e.target); if (!keep) closeSheet(); } catch (er) { sheetErr(er.message); }
  btn.disabled = false;
});
sheet.addEventListener('click', e => { if (e.target === sheet) closeSheet(); });
const need = (v, msg) => { v = String(v || '').trim(); if (!v) throw new Error(msg); return v; };

const editTask = (t = {}) => openSheet(t.id ? 'Editar tarea' : 'Nueva tarea', `
  ${field('Qué', `<input name="title" value="${esc(t.title)}" maxlength="300">`)}
  <div class="two">${field('Día', `<input type="date" name="date" value="${esc(t.date)}">`)}${field('Hora', `<input type="time" name="time" value="${esc(t.time)}">`)}</div>
  ${field('Dónde', `<input name="place" value="${esc(t.place)}" maxlength="200" placeholder="Dirección o lugar">`)}${t.place ? `<a class="link map" href="https://www.google.com/maps/search/?api=1&amp;query=${encodeURIComponent(t.place)}" target="_blank" rel="noopener noreferrer">Ver en el mapa</a>` : ''}
  ${whoSelect(t, S.data.me)}
  ${field('Repetir', `<select name="repeat">${Object.entries(L.REPEATS).map(([k, n]) => `<option value="${k}" ${k === (t.repeat || '') ? 'selected' : ''}>${n}</option>`).join('')}</select>`)}
  <div><label class="check"><input type="checkbox" name="star" ${t.star ? 'checked' : ''}> Es importante</label>
  <label class="check"><input type="checkbox" name="home" ${t.home ? 'checked' : ''}> Es de la casa</label></div>
  ${field('Detalles', `<textarea name="notes" rows="3">${esc(t.notes)}</textarea>`)}`, f => {
  const time = f.get('time'), repeat = f.get('repeat'), date = f.get('date') || (time || repeat ? today() : '');
  putWho('tasks', t, { title: need(f.get('title'), 'Escribí qué hay que hacer.'), date, time, end: time === t.time ? t.end || '' : '', repeat, place: f.get('place').trim(), star: !!f.get('star'), home: !!f.get('home'), notes: f.get('notes').trim(), day: date ? (date === t.date && t.day) || dayNum(date) : 0, ...(t.id ? {} : { done: false }) }, f.get('who'));
  commit();
}, delBtn('tasks', t.id, 'La tarea'));

const editHabit = (h = { days: [0, 1, 2, 3, 4, 5, 6] }) => openSheet(h.id ? 'Editar hábito' : 'Nuevo hábito', `
  ${field('Qué querés repetir', `<input name="name" value="${esc(h.name)}" maxlength="60" placeholder="Caminar 20 minutos">`)}
  <fieldset><legend>Qué días</legend><div class="days">${[1, 2, 3, 4, 5, 6, 0].map(d => `<label><input type="checkbox" name="d" value="${d}" ${h.days.includes(d) ? 'checked' : ''}><span>${cap(L.DOW[d].slice(0, 2))}</span></label>`).join('')}</div></fieldset>`, f => {
  const days = f.getAll('d').map(Number); if (!days.length) throw new Error('Elegí al menos un día.');
  put('habits', { id: h.id, name: need(f.get('name'), 'Ponele un nombre.'), days }); commit();
}, delBtn('habits', h.id, 'El hábito'));

function assign(c, id) {
  const x = find(c, id), ps = people().sort((a, b) => (b.id === S.data.me) - (a.id === S.data.me)), any = c === 'tasks' && !x.home ? 'Los dos' : 'Sin asignar';
  openSheet('¿Quién se encarga?', `<p>${esc(x.title)}</p><div class="pickwho">${[...ps.map(p => [p.id, p.id === S.data.me ? `Yo (${p.name})` : p.name]), ['', any]].map(([v, n]) => `<button type="button" class="btn" ${act('assign-to', { c, id, who: v })} aria-pressed="${(x.who || '') === v}">${esc(n)}${(x.who || '') === v ? icon('check') : ''}</button>`).join('')}</div>
    ${together() ? '' : `<p class="mute">Para asignarle cosas a tu pareja, primero tiene que entrar con tu invitación.</p><button type="button" class="link" ${act('invite')}>Invitar a tu pareja</button>`}`);
}
const editChore = (c = { days: [] }) => openSheet(c.id ? 'Editar rutina' : 'Nueva rutina de la casa', `
  ${field('Qué hay que hacer', `<input name="title" value="${esc(c.title)}" maxlength="100" placeholder="Limpiar los baños">`)}
  <fieldset><legend>Qué días</legend><div class="days round">${[1, 2, 3, 4, 5, 6, 0].map(d => `<label><input type="checkbox" name="d" value="${d}" aria-label="${cap(L.DOW[d])}" ${(c.id ? L.choreDays(c) : c.days).includes(d) ? 'checked' : ''}><span aria-hidden="true">${L.DOW[d][0].toUpperCase()}</span></label>`).join('')}</div><button type="button" class="link" ${act('days-all')}>Todos los días</button></fieldset>
  <label class="check"><input type="checkbox" name="alert" ${c.alert === false ? '' : 'checked'}> Mostrar como alerta en Hoy esos días</label>
  ${field('A qué hora (opcional)', `<input type="time" name="time" value="${esc(c.time)}">`)}
  ${together() ? field('A quién le toca', `<select name="who"><option value="">A cualquiera</option>${people().map(p => `<option value="${esc(p.id)}" ${p.id === c.who ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select>`) : ''}`, f => {
  const days = f.getAll('d').map(Number); if (!days.length) throw new Error('Elegí al menos un día.');
  put('chores', { id: c.id, title: need(f.get('title'), 'Escribí qué hay que hacer.'), days, freq: days.length === 7 ? 'daily' : 'weekly', day: days[0], time: f.get('time') || '', alert: !!f.get('alert'), who: f.get('who') || '' }); commit();
}, delBtn('chores', c.id, 'La rutina'));

const editGoal = (g = {}) => openSheet(g.id ? 'Editar meta' : 'Nueva meta', `
  ${field('Qué querés lograr', `<input name="title" value="${esc(g.title)}" maxlength="100" placeholder="Leer más">`)}
  <div class="two">${field('Llegar a', `<input name="target" inputmode="decimal" value="${esc(g.target)}" placeholder="12">`)}${field('De qué', `<input name="unit" value="${esc(g.unit)}" maxlength="30" placeholder="libros">`)}</div>
  <div class="two">${field('Voy por', `<input name="now" inputmode="decimal" value="${esc(g.now ?? 0)}">`)}${field('Cada toque suma', `<input name="step" inputmode="decimal" value="${esc(g.step ?? 1)}">`)}</div>
  ${field('Para cuándo (opcional)', `<input type="date" name="due" value="${esc(g.due)}">`)}`, f => {
  const target = L.parseAmount(f.get('target')); if (!(target > 0)) throw new Error('Poné a qué número querés llegar.');
  put('goals', { id: g.id, title: need(f.get('title'), 'Ponele un nombre.'), target, unit: f.get('unit').trim(), now: L.parseAmount(f.get('now')), step: L.parseAmount(f.get('step')) || 1, due: f.get('due') }); commit();
}, delBtn('goals', g.id, 'La meta'));

/* se edita lo que se ve en la lista: nombre limpio, categoría y modo ya resueltos */
const shownMove = m => ({ ...m, note: noteOf(m), cat: isOwn(m) ? m.cat : catOf(m), acct: payOf(m) === NOPAY ? '' : payOf(m), own: isOwn(m) });
const editMove = (m = { kind: 'out' }) => openSheet(m.id ? 'Editar movimiento' : 'Nuevo movimiento', `
  <div class="seg"><label><input type="radio" name="kind" value="out" ${m.kind === 'out' ? 'checked' : ''}><span>Gasto</span></label><label><input type="radio" name="kind" value="in" ${m.kind === 'in' ? 'checked' : ''}><span>Ingreso</span></label></div>
  <div class="two">${field(`Cuánto (${esc(currency())})`, `<input name="amount" inputmode="decimal" autocomplete="off" value="${m.amount ? String(m.amount).replace('.', ',') : ''}">`)}${field('Día', `<input type="date" name="date" value="${esc(m.date || today())}">`)}</div>
  ${payPick(m)}
  ${field('Detalle', `<input name="note" value="${esc(m.note)}" maxlength="120">`)}
  <div class="only-out">${field('En qué', `<select name="cat"><option value="">Según el detalle</option>${catOptions(L.CATS, m.kind === 'out' && m.cat)}</select>`)}</div>
  <div class="only-in">${field('De dónde viene', `<select name="icat"><option value="">Según el detalle</option><optgroup label="Ingreso">${catOptions(L.INCOME, m.kind === 'in' && m.cat)}</optgroup><optgroup label="Devolución de un gasto">${catOptions(L.CATS, m.kind === 'in' && m.cat)}</optgroup></select>`)}</div>
  ${whoSelect(m, S.data.me, 'De quién')}`, f => {
  const amount = L.parseAmount(f.get('amount')), note = f.get('note').trim(), own = f.get('acct') === OWNPAY, kind = f.get('kind'); if (!(amount > 0)) throw new Error('Poné un importe mayor a cero.');
  const chosen = own ? '' : f.get(kind === 'out' ? 'cat' : 'icat'), cat = own ? '' : chosen || learned(kind, note) || (kind === 'out' ? L.guessCat(note) : L.guessIn(note)), turned = !!m.id && own !== isOwn(m), picked = turned || (!!chosen && chosen !== m.cat);
  putWho('moves', m, { kind, amount, note, date: f.get('date') || today(), cat, catBy: !own && (!!m.catBy || !!chosen), own, ownBy: turned || !!m.ownBy, acct: own ? m.acct || '' : f.get('acct') || '' }, f.get('who'));
  const key = L.merchantKey(note), same = picked && key ? all('moves').filter(x => x.id !== m.id && x.kind === kind && (isOwn(x) !== own || (!own && (vague(x) ? x.cat : catOf(x)) !== cat)) && !isRefund(x) && L.merchantKey(noteOf(x)) === key) : [];
  if (own && !(m.id && isOwn(m))) UI.fold.own = true;
  if (picked && key) setMark(learnKey(kind, note), own ? 'own' : cat);
  commit();
  if (same.length) toast(`Hay ${same.length} más de «${note}».`, 'Cambiarlos también', () => { same.forEach(x => put('moves', { id: x.id, cat, catBy: !own, own, ownBy: turned || !!x.ownBy })); commit(); toast(own ? 'Listo, tampoco cuentan.' : 'Listo, quedaron en la misma categoría.'); });
}, delBtn('moves', m.id, 'El movimiento'));

const editBudget = () => openSheet('Presupuesto por mes', `<p class="mute">Dejá vacías las que no quieras limitar.</p>${Object.entries(L.CATS).map(([k, c]) => field(c.name, `<input name="${k}" inputmode="decimal" value="${mark(`b|${k}`) ? String(mark(`b|${k}`)).replace('.', ',') : ''}">`)).join('')}`, f => {
  Object.keys(L.CATS).forEach(k => { const v = L.parseAmount(f.get(k)); if (v !== (mark(`b|${k}`) || 0)) setMark(`b|${k}`, v); }); commit();
});
const editNote = (n = {}) => openSheet(n.id ? 'Nota' : 'Nueva nota', `${field('Texto', `<textarea name="text" rows="9">${esc(n.text)}</textarea>`)}<label class="check"><input type="checkbox" name="pin" ${n.pin ? 'checked' : ''}> Dejar fija arriba</label>`, f => {
  put('notes', { id: n.id, text: need(f.get('text'), 'La nota está vacía.'), pin: !!f.get('pin') }); commit();
}, delBtn('notes', n.id, 'La nota'));
const editAlert = (a = {}) => openSheet(a.id ? 'Editar alerta' : 'Nueva alerta', `${field('Qué hay que recordar', `<input name="text" value="${esc(a.text)}" maxlength="160" placeholder="Sacar la basura">`)}
  <div class="two">${field('Día', `<input type="date" name="date" value="${esc(a.date || today())}">`)}${field('Hora (opcional)', `<input type="time" name="time" value="${esc(a.time)}">`)}</div>
  ${field('Repetir', `<select name="repeat">${Object.entries(L.REPEATS).map(([k, n]) => `<option value="${k}" ${k === (a.repeat || '') ? 'selected' : ''}>${n}</option>`).join('')}</select>`)}${whoSelect(a, '')}`, f => {
  putWho('alerts', a, { text: need(f.get('text'), 'Escribí la alerta.'), date: f.get('date') || today(), time: f.get('time'), repeat: f.get('repeat') }, f.get('who')); commit();
}, delBtn('alerts', a.id, 'La alerta'));
const editDate = (d = {}) => openSheet(d.id ? 'Editar fecha' : 'Nueva fecha', `${field('Qué es', `<input name="title" value="${esc(d.title)}" maxlength="120" placeholder="Cumpleaños de Ana">`)}${field('Día', `<input type="date" name="date" value="${esc(d.date)}">`)}
  <label class="check"><input type="checkbox" name="yearly" ${d.yearly ? 'checked' : ''}> Se repite todos los años</label>${whoSelect(d, '')}`, f => {
  putWho('dates', d, { title: need(f.get('title'), 'Escribí qué es.'), date: need(f.get('date'), 'Elegí el día.'), yearly: !!f.get('yearly') }, f.get('who')); commit();
}, delBtn('dates', d.id, 'La fecha'));
function journal() {
  const ds = [...new Set(Object.keys(S.data.marks).filter(k => /^j[mt]\|/.test(k)).map(k => k.slice(3)))].filter(d => mark(`jm|${d}`) != null || mark(`jt|${d}`)).sort().reverse().slice(0, 60);
  openSheet('Tus días', ds.length ? `<ul class="plain">${ds.map(d => `<li class="jr"><b>${cap(longDate(d))}</b><span>${MOODS[mark(`jm|${d}`)] || ''}</span>${mark(`jt|${d}`) ? `<p>${esc(mark(`jt|${d}`))}</p>` : ''}</li>`).join('')}</ul>` : '<p class="mute">Todavía no anotaste ningún día.</p>');
}

/* ---------- token y contraseña ---------- */
const tokenHelp = () => `<details><summary>¿Cómo saco el token?</summary><ol>
  <li>Entrá a <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">GitHub, token nuevo</a>.</li>
  <li><b>Token name:</b> horizonte. <b>Expiration:</b> la más larga que te deje.</li>
  <li><b>Repository access:</b> Only select repositories, y elegí <b>${esc(St.repo().repo)}</b>.</li>
  <li><b>Permissions, Contents:</b> Read and write.</li><li>Generate token, copialo y pegalo acá.</li></ol></details>`;
const tokenFields = () => { const r = St.repo(); return `${field('Token de GitHub', '<input type="password" name="token" autocomplete="off" placeholder="github_pat_…" required>')}
  <details><summary>Guardar en otro repo</summary><p class="mute">Puede ser uno privado, si le das acceso al token.</p><div class="two">${field('Usuario', `<input name="owner" value="${esc(r.owner)}" required>`)}${field('Repo', `<input name="repo" value="${esc(r.repo)}" required>`)}</div></details>`; };
const editToken = () => openSheet(St.hasToken() ? 'Cambiar token' : 'Conectar con GitHub', tokenHelp() + tokenFields(), async f => { await St.connect(need(f.get('token'), 'Pegá el token.'), f.get('owner'), f.get('repo')); toast('Conectado con GitHub.'); });
const editPw = () => openSheet('Cambiar contraseña', `${field('Contraseña actual', '<input type="password" name="old" autocomplete="current-password">', 'Si no te la acordás, poné tu código de recuperación.')}${field('Contraseña nueva', '<input type="password" name="pw" autocomplete="new-password">', 'Mínimo 10 caracteres. Tus otros dispositivos te van a pedir la nueva.')}${field('Repetila', '<input type="password" name="pw2" autocomplete="new-password">')}`, async f => {
  checkPw(f); await St.changePassword(f.get('old'), f.get('pw')); toast('Contraseña cambiada.');
});
function checkPw(f) {
  if (f.get('pw').length < 10) throw new Error('Usá al menos 10 caracteres. Tres o cuatro palabras sueltas funcionan bien.');
  if (f.get('pw') !== f.get('pw2')) throw new Error('Las contraseñas no coinciden.');
}

function inviteSheet() {
  if (!St.hasToken()) return toast('Primero conectá la app con GitHub, más abajo.');
  openSheet('Invitar a tu pareja', `<p>Creá en GitHub un segundo token, igual al tuyo, para tu pareja. Así podés anularlo cuando quieras sin tocar el tuyo.</p>${tokenHelp()}
    ${field('Token para tu pareja', '<input type="password" name="token" autocomplete="off" placeholder="github_pat_…">')}`, async f => {
    const code = await St.invite(need(f.get('token'), 'Pegá el token.'));
    openSheet('Invitación lista', `<p>Mandásela por un chat privado. En <b>${esc(location.origin + location.pathname)}</b> tiene que tocar «Tengo una invitación» y pegarla. Después elige su propia contraseña.</p>
      ${field('Invitación', `<textarea id="inv" rows="5" readonly>${code}</textarea>`, 'Quien la tenga puede ver y cambiar lo compartido. No da acceso a tu parte privada.')}`, null, `<button type="button" class="btn primary" ${act('copy')}>Copiar</button>`);
    return true;
  });
}

async function codeSheet() {
  const { code, saved } = await St.recoveryCode(); render(true);
  openSheet('Tu código de recuperación', `<p>Guardalo fuera de esta app: en un gestor de contraseñas o en un papel. Si olvidás tu contraseña, con este código elegís otra y no perdés nada.</p>
    ${field('Código', `<textarea id="inv" class="code" rows="2" readonly>${code}</textarea>`, 'No se lo pases a nadie: abre tu parte privada.')}
    ${saved ? '' : '<p class="late">Todavía no se pudo guardar en GitHub. El código va a servir recién cuando diga «Guardado».</p>'}`, null, `<button type="button" class="btn" ${act('copy')}>Copiar</button><button type="button" class="btn primary" ${act('close')}>Ya lo guardé</button>`);
}

/* ---------- acciones ---------- */
const ACTIONS = {
  go: d => go(d.to),
  more: () => openSheet('Más', `<div class="more">${EXTRA.map(k => `<button type="button" ${act('go', { to: k })}>${icon(k)}<span>${VIEWS[k]}</span>${k === 'ajustes' ? '' : scope(PRIVATE.includes(k))}</button>`).join('')}</div><button type="button" class="sync" ${act('sync')} data-state="${S.state}"><i></i><span>${syncLabel()}</span></button>`),
  sync: () => {
    if (!St.hasToken()) return editToken();
    if (/token|permiso|repo\b/i.test(S.msg)) { toast(S.msg); return editToken(); }
    closeSheet(); (St.dirty() ? St.sync() : St.pull()).then(() => toast(S.state === 'ok' ? 'Todo guardado.' : S.msg || syncLabel()));
  },
  close: closeSheet,
  del: d => { closeSheet(); remove(d.c, d.id, d.what); },
  tick: d => toggleTask(d.id),
  task: d => editTask(find('tasks', d.id)),
  'task-new': d => editTask({ date: d.d }),
  pick: () => {
    const pool = all('tasks').filter(t => mine(t) && !over(t) && (!t.date || t.date <= today()));
    let t = L.suggest(pool, today(), UI.skip);
    if (!t) { UI.skip = []; t = L.suggest(pool, today()); }
    if (!t) return;
    UI.skip.push(t.id); UI.pick = t.id; render(true);
    $('.picked')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    toast(`Empezá por «${t.title}». Solo esa.`);
  },
  habit: d => { const h = find('habits', d.id); setMark(`h|${d.id}|${d.d}`, !habitDone(h, d.d)); commit(); },
  'habit-edit': d => editHabit(d.id && find('habits', d.id) || undefined),
  chore: d => { const c = find('chores', d.id); setMark(`c|${c.id}|${L.chorePeriod(c, today())}`, !choreDone(c, today())); commit(); },
  'days-all': () => { const xs = [...sheet.querySelectorAll('[name=d]')], on = !xs.every(x => x.checked); xs.forEach(x => { x.checked = on; }); },
  'chore-edit': d => editChore(d.id && find('chores', d.id) || undefined),
  file: d => viewFile(d.id), 'file-read': d => readTimes(d.id),
  'file-del': async d => {
    if (!confirm('¿Borrar este archivo para los dos? No se puede deshacer. Los horarios que ya pasaste a la agenda quedan.')) return;
    try { await St.deleteFile(d.id); } catch (e) { return sheetErr(e.message); }
    closeSheet(); put('files', { id: d.id, deleted: true }); commit(); toast('Archivo borrado.');
  },
  'goal-edit': d => editGoal(d.id && find('goals', d.id) || undefined),
  'goal-add': d => { const g = find('goals', d.id); put('goals', { id: g.id, now: Math.max(0, Math.round((g.now + g.step * d.n) * 100) / 100) }); commit(); },
  'move-edit': d => editMove(d.id && find('moves', d.id) ? shownMove(find('moves', d.id)) : undefined),
  assign: d => assign(d.c, d.id),
  'assign-to': d => {
    const x = find(d.c, d.id), was = x.who || '', set = who => { put(d.c, { id: d.id, who }); commit(); };
    closeSheet(); if (was === d.who) return;
    set(d.who); toast(d.who === S.data.me ? 'Te encargás vos.' : d.who ? `Le toca a ${personName(d.who)}.` : d.c === 'tasks' && !x.home ? 'Es de los dos.' : 'Quedó sin asignar.', 'Deshacer', () => set(was));
  },
  budget: editBudget, speak: () => speak($('#cap')),
  'alert-edit': d => editAlert(d.id && find('alerts', d.id) || undefined),
  'alert-ok': d => { const k = `x|${d.id}|${today()}`; setMark(k, true); commit(); toast('Alerta lista.', 'Deshacer', () => { setMark(k, false); commit(); }); },
  span: () => { UI.month = UI.month.length === 4 ? (today().startsWith(UI.month) ? today().slice(0, 7) : UI.month + '-12') : UI.month.slice(0, 4); render(true); },
  'bank-names': () => openSheet('Sus nombres en el banco', `${field('Nombre y apellido de cada uno', `<input name="names" value="${esc(mark('k|@'))}" maxlength="200" placeholder="Ana Pérez, Juan Gómez">`, 'Separados por una coma. Solo los movimientos entre estas personas son traspasos.')}`, f => { const v = need(f.get('names'), 'Escribí los nombres.'); if (L.splitNames(v).some(n => !/\s/.test(n))) throw new Error('Poné nombre y apellido de cada uno, separados por una coma.'); setMark('k|@', v); commit(); }),
  slice: d => { UI.slice = UI.slice === d.id ? '' : d.id; if (UI.slice) UI.fold.out = true; render(true); if (UI.slice) $('[data-fold=out]')?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); },
  'all-moves': d => { UI.full[d.id] = true; render(true); },
  'note-edit': d => editNote(d.id && find('notes', d.id) || undefined),
  'date-edit': d => editDate(d.id && find('dates', d.id) || undefined),
  shop: d => { put('shop', { id: d.id, done: !find('shop', d.id).done }); commit(); },
  'shop-clear': () => { const ids = all('shop').filter(x => x.done).map(x => x.id); ids.forEach(id => put('shop', { id, deleted: true })); commit(); toast('Lista ordenada.', 'Deshacer', () => { ids.forEach(id => put('shop', { id, deleted: false })); commit(); }); },
  mood: d => { const k = `jm|${today()}`; setMark(k, mark(k) === +d.i ? null : +d.i); commit(); },
  journal,
  'dish-edit': d => editDish(d.id ? find('dishes', d.id) : { name: d.name }), 'dish-plan': d => planDish(d.id),
  'dish-buy': d => { const n = addToShop(L.dishIdeas([find('dishes', d.id)], all('pantry'))[0].missing); toast(n ? `${plural(n, 'cosa agregada', 'cosas agregadas')} a la lista del súper.` : 'Ya estaba todo en la lista del súper.'); },
  'all-ideas': () => { UI.allIdeas = true; render(true); },
  used: d => { const p = find('pantry', d.id); put('pantry', { id: p.id, deleted: true }); commit(); toast(`Se terminó: ${p.text}.`, 'Sumar al súper', () => { addToShop([p.text]); toast('Agregado a la lista del súper.'); }); },
  'shop-store': () => { const xs = all('shop').filter(x => x.done); addToPantry(xs.map(x => x.text)); xs.forEach(x => put('shop', { id: x.id, deleted: true })); commit(); toast('Guardado en heladera y despensa.'); },
  'meals-copy': () => { for (let i = 0; i < 7; i++) MEALS.forEach(([k]) => { const d = addDays(UI.week, i), v = mark(`m|${addDays(d, -7)}|${k}`); if (v) setMark(`m|${d}|${k}`, v); }); commit(); },
  step: d => {
    if (d.what === 'week') UI.week = +d.n ? addDays(UI.week, 7 * d.n) : L.mondayOf(today());
    else if (UI.month.length === 4) UI.month = +d.n ? String(+UI.month + +d.n) : today().slice(0, 7);
    else UI.month = +d.n ? L.addMonths(UI.month + '-01', +d.n).slice(0, 7) : today().slice(0, 7);
    render(true);
  },
  token: editToken, pw: editPw, invite: inviteSheet, code: codeSheet,
  copy: async () => { const t = $('#inv'); try { await navigator.clipboard.writeText(t.value); toast('Copiado.'); } catch { t.select(); toast('Copiala con Ctrl+C o manteniendo apretado.'); } },
  lock: async () => { await St.sync(); if (S.state === 'error' && !confirm('Hay cambios sin subir. Quedan guardados en este dispositivo. ¿Bloquear igual?')) return; St.lock(); },
  disconnect: async () => {
    await Promise.all([St.sync(), St.flushMedia()]);
    const lost = !St.hasToken() || St.dirty() || St.unsent();
    if (!confirm(lost ? 'Los datos que solo están en este dispositivo se van a borrar y no se pueden recuperar. Descargá una copia antes. ¿Desconectar igual?' : '¿Desconectar este dispositivo? Tus datos siguen guardados en GitHub.')) return;
    St.disconnect();
  },
  export: () => {
    const { casaKey, me, rec, ...copy } = S.data;
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(copy, null, 1)], { type: 'application/json' }));
    a.download = `horizonte-${today()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b) ACTIONS[b.dataset.act]?.(b.dataset); });
const Gym = createGym({ S, St, all, find, put, esc, icon, toast, openSheet, sheet, today, render });
Object.assign(ACTIONS, Gym.actions);
$('#view').addEventListener('submit', e => {
  e.preventDefault(); const text = new FormData(e.target).get('text');
  if (e.target.dataset.form === 'capture') capture(text);
  if (e.target.dataset.form === 'pantry') { const place = e.target.dataset.place, xs = L.splitItems(text); if (!xs.length) return; addToPantry(xs, place); commit(); $('#pan-' + place).focus(); }
  if (e.target.dataset.form === 'home') {
    const p = L.parseCapture(text, today()); if (!p) return;
    const x = p.type === 'task' ? p : { title: cap(text.trim()), date: '', time: '', repeat: '', star: false };
    put('tasks', { title: x.title, place: x.place || '', date: x.date, time: x.time, repeat: x.repeat, star: x.star, who: '', priv: !!x.priv, day: x.date ? dayNum(x.date) : 0, home: true, done: false }); commit(); $('#home-in').focus();
  }
  if (e.target.dataset.form === 'shop') { const items = text.split(',').map(s => cap(s.trim())).filter(Boolean); if (!items.length) return; items.forEach(x => put('shop', { text: x, done: false })); commit(); $('#shop-in').focus(); toast('Agregado a la lista del súper.'); }
});
$('#view').addEventListener('input', e => { if (e.target.id === 'cap') { UI.draft = e.target.value; $('#cap-hint').innerHTML = captureHint(UI.draft); } });
$('#view').addEventListener('change', async e => {
  const el = e.target;
  if (el.dataset.mark) { setMark(el.dataset.mark, el.value.trim()); if (el.dataset.mark === 's|name' && el.value.trim()) setMark('p|' + S.data.me, el.value.trim()); St.changed(); }
  if (el.id === 'theme') { St.pref('theme', el.value || null); applyTheme(); }
  if (el.id === 'payer') { UI.payer = el.value; render(true); }
  if (el.id === 'statement' && el.files[0]) { const f = el.files[0]; el.value = ''; loadStatement(f); }
  if (el.id === 'attach' && el.files[0]) { const f = el.files[0]; el.value = ''; pickFile(f); }
  if (el.id === 'import' && el.files[0]) {
    try {
      const d = JSON.parse(await el.files[0].text());
      if (!d || !Array.isArray(d.tasks) || !d.marks) throw 0;
      const { me, casaKey } = S.data; S.data = { ...L.merge(S.data, d), me, casaKey }; commit(); toast('Copia recuperada y combinada con lo que ya tenías.');
    } catch { toast('Ese archivo no es una copia de Horizonte.'); el.value = ''; }
  }
});
$('#view').addEventListener('focusout', () => setTimeout(() => pending && render(), 150));

let toastT;
function toast(msg, label, fn) {
  const t = $('#toast'); t.innerHTML = `<span>${esc(msg)}</span>${label ? `<button>${label}</button>` : ''}`; t.hidden = false;
  if (t.showPopover) { if (t.matches(':popover-open')) t.hidePopover(); t.showPopover(); } // por encima de las ventanas
  if (label) $('button', t).onclick = () => { t.hidden = true; fn(); };
  clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, label ? 6000 : 3500);
}

$('#view').addEventListener('toggle', e => { const k = e.target.dataset?.fold; if (k) UI.fold[k] = e.target.open; }, true); // recuerda qué carpetas están abiertas

/* ---------- dictado: un micrófono que acompaña al cuadro de texto en uso ---------- */
const mic = document.createElement('button');
mic.type = 'button'; mic.className = 'mic'; mic.innerHTML = icon('mic'); mic.hidden = true;
let micFor = null;
function placeMic() {
  if (!micFor?.isConnected) { mic.hidden = true; micFor = null; return; }
  const r = micFor.getBoundingClientRect(), box = micFor.closest('.sheet-b')?.getBoundingClientRect();
  mic.style.left = r.right - 48 + 'px'; mic.style.top = (micFor.tagName === 'TEXTAREA' ? r.top + 4 : r.top + r.height / 2 - 22) + 'px';
  mic.hidden = !!box && (r.top + 24 < box.top || r.top + 24 > box.bottom);
}
function micLabel() {
  const on = V.dictating();
  for (const b of [mic, $('.cap-mic')]) if (b) { const live = on && (b === mic ? on === micFor : on.id === 'cap'); b.classList.toggle('live', !!live); b.setAttribute('aria-label', live ? 'Terminar de dictar' : 'Dictar'); }
}
function speak(el) {
  if (!el) return;
  if (V.dictating() === el) return V.stopDictation();
  const capt = el.id === 'cap'; if (capt) { el.value = ''; UI.draft = ''; }
  V.dictate(el, ({ said, error }) => {
    micLabel(); $('#toast').hidden = true;
    if (error) toast(error); else if (capt && said) { el.blur(); capture(el.value, true); }
    if (pending) render();
  });
  micLabel(); if (V.dictating()) toast(capt ? 'Te escucho. Por ejemplo: «mañana a las 15 dentista».' : 'Te escucho. Tocá el micrófono para terminar.');
}
if (V.canDictate) {
  mic.addEventListener('pointerdown', e => e.preventDefault()); mic.addEventListener('mousedown', e => e.preventDefault()); // no le saca el foco al cuadro
  mic.addEventListener('click', () => speak(micFor));
  document.addEventListener('focusin', e => {
    if (e.target === mic || e.target.id === 'cap' || !V.isTextBox(e.target) || e.target.closest('#gate')) { if (e.target !== mic) { micFor = null; mic.hidden = true; } return; }
    micFor = e.target; micFor.classList.add('has-mic'); (micFor.closest('dialog') || document.body).append(mic); placeMic(); setTimeout(placeMic, 350); micLabel();
  });
  document.addEventListener('focusout', () => setTimeout(() => { if (micFor && document.activeElement !== micFor && document.activeElement !== mic && V.dictating() !== micFor) { micFor = null; mic.hidden = true; } }, 150));
  document.addEventListener('scroll', placeMic, true); addEventListener('resize', placeMic);
  sheet.addEventListener('submit', V.cancelDictation, true); sheet.addEventListener('close', V.cancelDictation);
}

/* ---------- entrada ---------- */
const gateBody = $('#gate-body');
function gate(html, submit) {
  $('#app').hidden = true; $('#gate').hidden = false;
  gateBody.innerHTML = `<p class="gate-logo">Horizonte</p>${html}`;
  const form = $('form', gateBody);
  if (form) form.onsubmit = async e => {
    e.preventDefault(); const btn = $('[type=submit]', form), err = $('.err', form), text = btn.textContent;
    btn.disabled = true; btn.textContent = 'Un segundo…'; err.hidden = true;
    try { await submit(new FormData(form)); } catch (er) { err.hidden = false; err.textContent = er.message; }
    btn.disabled = false; btn.textContent = text;
  };
  $('input', gateBody)?.focus();
}
const ERR = '<p class="err" role="alert" hidden></p>';
async function boot() {
  gate('<p class="mute">Abriendo…</p>');
  const r = await St.start();
  if (r.screen === 'open') return enter();
  if (r.screen === 'connect') {
    gate(`<h1>Conectá este dispositivo</h1><p>Tus datos se guardan cifrados en tu repo de GitHub. El token se pega una sola vez en cada dispositivo.</p>${tokenHelp()}<form>${tokenFields()}${ERR}<button class="btn primary" type="submit">Conectar</button></form><button class="link" id="g-inv">Tengo una invitación</button><button class="link" id="g-local">Usar solo en este dispositivo</button>`,
      async f => { await St.connect(f.get('token'), f.get('owner'), f.get('repo')); await boot(); });
    if (r.error) { const e = $('.err', gateBody); e.hidden = false; e.textContent = r.error; }
    $('#g-inv').onclick = gateInvite;
    $('#g-local').onclick = () => { St.useLocal(); boot(); };
  } else if (r.screen === 'create') {
    gate(`<h1>${r.invited ? 'Te damos la bienvenida' : 'Creá tu entrada'}</h1><p>Con tu contraseña se cifra tu parte privada${r.invited ? ', que solo vas a ver vos' : ''}. Al entrar te vamos a dar un <b>código de recuperación</b> por si algún día la olvidás.</p><form>
      ${field('Tu nombre', '<input name="name" maxlength="40" autocomplete="given-name" required>')}      ${field('Contraseña', '<input type="password" name="pw" autocomplete="new-password" required>', 'Mínimo 10 caracteres. Tres o cuatro palabras sueltas funcionan bien.')}${field('Repetila', '<input type="password" name="pw2" autocomplete="new-password" required>')}${ERR}<button class="btn primary" type="submit">Crear y entrar</button></form>${r.invited ? '<button class="link" id="g-have">Ya tengo contraseña</button>' : ''}`,
      async f => { checkPw(f); await St.create(f.get('pw'), need(f.get('name'), 'Escribí tu nombre.')); enter(); codeSheet(); });
    if (r.invited) $('#g-have').onclick = () => { St.forgetInvite(); boot(); };
  } else {
    gate(`<h1>Hola de nuevo</h1>${r.err ? `<p class="late">${esc(r.err.message)} Podés abrir la copia de este dispositivo.</p>` : ''}<form>${field('Contraseña', '<input type="password" name="pw" autocomplete="current-password" required>')}
      <label class="check"><input type="checkbox" name="keep" checked> Recordarme en este dispositivo</label>${ERR}<button class="btn primary" type="submit">Entrar</button></form><button class="link" id="g-forgot">Olvidé mi contraseña</button><button class="link" id="g-reset">Usar otro token</button>`,
      async f => { if (!await St.unlock(r, f.get('pw'), !!f.get('keep'))) throw new Error('La contraseña no es correcta.'); enter(); });
    $('#g-forgot').onclick = () => gateRecover(r);
    $('#g-reset').onclick = () => { if (confirm('Se borra la copia de este dispositivo, incluidos los cambios sin subir. Lo que ya está en GitHub no se toca. ¿Seguir?')) St.disconnect(); };
  }
}
function gateRecover(r) {
  if (!r.people.some(p => p.env.rec)) {
    gate('<h1>Falta el código</h1><p>Esta entrada no tiene código de recuperación. Si la app sigue abierta en otro dispositivo, crealo ahí desde Ajustes y volvé a intentar.</p><button class="btn primary" id="g-back">Volver</button>');
  } else {
    gate(`<h1>Elegí otra contraseña</h1><p>Necesitás el código de recuperación que guardaste.</p><form>${field('Código de recuperación', '<input name="code" class="code" autocomplete="off" autocapitalize="characters" spellcheck="false" required>')}
      ${field('Contraseña nueva', '<input type="password" name="pw" autocomplete="new-password" required>', 'Mínimo 10 caracteres.')}${field('Repetila', '<input type="password" name="pw2" autocomplete="new-password" required>')}${ERR}<button class="btn primary" type="submit">Cambiar y entrar</button></form><button class="link" id="g-back">Volver</button>`,
      async f => { checkPw(f); if (!await St.recover(r, f.get('code'), f.get('pw'))) throw new Error('El código no es correcto. Revisá que esté completo.'); enter(); toast('Listo, ya tenés contraseña nueva.'); });
  }
  $('#g-back').onclick = boot;
}
function gateInvite() {
  gate(`<h1>Pegá tu invitación</h1><p>Es el código que te mandó tu pareja. Se usa una sola vez en cada dispositivo.</p><form>${field('Invitación', '<textarea name="code" rows="4" autocomplete="off" required></textarea>')}${ERR}<button class="btn primary" type="submit">Seguir</button></form><button class="link" id="g-back">Volver</button>`,
    async f => { await St.acceptInvite(f.get('code')); await boot(); });
  $('#g-back').onclick = boot;
}
function enter() { navigator.storage?.persist?.(); // le pide al navegador que no borre la sesión guardada
  $('#gate').hidden = true; $('#app').hidden = false; gateBody.innerHTML = ''; render(true); }

/* ---------- reloj, tema y sincronización de fondo ---------- */
const darkMq = matchMedia('(prefers-color-scheme: dark)');
function applyTheme() { document.documentElement.dataset.theme = St.pref('theme') || (darkMq.matches ? 'dark' : 'light'); $('meta[name=theme-color]').content = document.documentElement.dataset.theme === 'dark' ? '#121614' : '#FFFFFF'; }
applyTheme();
darkMq.addEventListener('change', applyTheme);
/* el reloj se mueve solo; al cambiar el minuto se redibuja Hoy, así las alertas se marcan a su hora */
setInterval(() => { const c = $('#clock'); if (document.hidden || !S.data || !c || c.textContent === clock()) return; c.textContent = clock(); if (!sheet.open) render(); }, 2000);
St.on({
  render: () => render(),
  state: () => { document.querySelectorAll('.sync').forEach(b => { b.dataset.state = S.state; $('span', b).textContent = syncLabel(); }); if (UI.view === 'ajustes' && S.data) render(); },
  lock: () => { Gym.reset(); closeSheet(); $('#toast').hidden = true; $('#view').innerHTML = ''; UI.view = 'hoy'; UI.draft = ''; boot(); }
});
setInterval(() => {
  if (!document.hidden && S.data) St.pull();
}, 60000);
document.addEventListener('visibilitychange', () => { if (!S.data) return; if (document.hidden) { if (St.dirty()) St.sync(); } else { if (!sheet.open) render(); St.pull(); } });
addEventListener('online', () => St.pull());
addEventListener('beforeunload', e => { if (S.data && St.hasToken() && St.dirty()) { St.sync(); e.preventDefault(); } });
/* versión nueva: se busca al volver a la app y se aplica sola, cuando no hay nada a medio escribir ni sin guardar */
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  const had = !!navigator.serviceWorker.controller; let fresh = false;
  const busy = () => sheet.open || UI.draft || (S.data && St.dirty()) || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) || [...document.querySelectorAll('#gate input, #gate textarea')].some(i => i.value);
  const apply = () => { if (fresh && !busy()) { fresh = false; location.reload(); } };
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => document.addEventListener('visibilitychange', () => { if (!document.hidden) { r.update().catch(() => {}); apply(); } }));
  navigator.serviceWorker.addEventListener('controllerchange', () => { fresh = had; apply(); });
  setInterval(apply, 5000);
}

if (!globalThis.crypto?.subtle) gate('<p class="err">Este navegador no puede cifrar los datos. Abrí la página con https.</p>'); else boot();
