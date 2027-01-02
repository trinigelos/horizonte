/* Cuentas del gym, sin pantalla: semana, racha, score, series por músculo, mejoras y qué peso conviene */
import { DONE, SKIP, PENDING, fmt } from './gym-model.js';
export const MUSCLES = ['Cuádriceps', 'Isquiotibiales', 'Glúteos', 'Pantorrillas', 'Espalda', 'Pecho', 'Hombros', 'Bíceps', 'Tríceps', 'Zona media'];
/* series semanales por músculo: desde 10 se suele hablar de hipertrofia; 20 es el techo que se muestra */
export const GROW = 10, FULL = 20;
const plain = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const GUESS = [
  [/triceps|fondos/, 'Tríceps'], [/isquio|femoral|peso muerto|rumano/, 'Isquiotibiales'], [/biceps|curl/, 'Bíceps'], [/pantorr|gemelo/, 'Pantorrillas'],
  [/abduct|glute|puente|hip thrust|patada/, 'Glúteos'], [/pallof|plancha|abdom|abdominal|oblicu|crunch|diagonal|rotacion|espinal/, 'Zona media'],
  [/jalon|polea al pecho|remo|dorsal|dominada|espalda|trapecio|escapula/, 'Espalda'], [/pecho|mariposa|apertura|banca|flexiones/, 'Pecho'],
  [/militar|hombro|vuelos|elevacion(es)? lateral/, 'Hombros'], [/cuadriceps|prensa|sentadilla|estocada|bulgara|hack/, 'Cuádriceps']
];
export const guess = name => GUESS.find(([rx]) => rx.test(plain(name)))?.[1] || '';
export const muscle = e => e.muscle ?? guess(e.name);

const at = d => new Date(d + 'T12:00'), ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const plus = (d, n) => { const x = at(d); x.setDate(x.getDate() + n); return ymd(x); };
export const monday = d => plus(d, -((at(d).getDay() + 6) % 7));
const count = (l, s) => l.items.reduce((n, i) => n + i.sets.filter(x => x.s === s).length, 0);
export const doneSets = l => count(l, DONE);
/* entrenamientos de la semana que empieza el lunes mon; solo cuentan los que tienen alguna serie hecha */
export const inWeek = (logs, mon) => { const end = plus(mon, 7); return logs.filter(l => l.date >= mon && l.date < end && doneSets(l)); };
export const visits = (logs, mon) => new Set(inWeek(logs, mon).map(l => l.date)).size;
/* semanas seguidas cumpliendo la meta; la actual suma cuando se cumple, y no corta la racha mientras está en curso */
export function streak(logs, goal, today) {
  let w = monday(today), n = visits(logs, w) >= goal ? 1 : 0;
  for (w = plus(w, -7); visits(logs, w) >= goal; w = plus(w, -7)) n++;
  return n;
}
export function byMuscle(logs, muscleOf) {
  const out = {};
  for (const l of logs) for (const i of l.items) { const m = muscleOf(i), n = i.sets.filter(s => s.s === DONE).length; if (m && n) out[m] = (out[m] || 0) + n; }
  return out;
}
const best = it => { const d = it.sets.filter(s => s.s === DONE); return { kg: d.reduce((m, s) => Math.max(m, s.kg ?? 0), 0), reps: d.reduce((n, s) => n + s.r, 0), n: d.length }; };
/* todas las veces que se hizo un ejercicio, de la más vieja a la más nueva */
export const history = (logs, exId) => logs.flatMap(l => { const i = l.items.find(x => x.id === exId); return i && best(i).n ? [{ date: l.date, item: i, ...best(i) }] : []; });
/* qué mejoró en la semana, comparado con la última vez anterior */
export function gains(logs, mon) {
  const out = [], end = plus(mon, 7), ids = new Set(inWeek(logs, mon).flatMap(l => l.items.map(i => i.id)));
  for (const id of ids) {
    const h = history(logs, id).filter(x => x.date < end), now = h.filter(x => x.date >= mon); if (!now.length) continue;
    const before = h.filter(x => x.date < mon).at(-1) || (now.length > 1 ? now[0] : null), b = now.at(-1); if (!before || before === b) continue;
    const name = b.item.name, sec = b.item.sec;
    if (before.kg && b.kg > before.kg) out.push({ id, name, type: 'kg', from: before.kg, to: b.kg }); else if (b.kg === before.kg && b.reps > before.reps) out.push({ id, name, type: sec ? 'sec' : 'reps', from: before.reps, to: b.reps });
  }
  return out;
}
/* 50 por ir, 30 por completar las series, 20 por mejorar (5 por ejercicio) */
export function score(logs, mon, goal) {
  const ls = inWeek(logs, mon), v = visits(logs, mon); if (!v) return { total: 0, go: 0, sets: 0, better: 0 };
  const d = ls.reduce((n, l) => n + count(l, DONE), 0), all = ls.reduce((n, l) => n + count(l, DONE) + count(l, SKIP) + (l.live ? 0 : count(l, PENDING)), 0);
  const go = Math.round(50 * Math.min(1, v / goal)), sets = Math.round(30 * d / all), better = Math.min(20, 5 * gains(logs, mon).length);
  return { total: go + sets + better, go, sets, better };
}
const round = n => Math.round(n * 100) / 100;
/* Subir: dos veces seguidas con el mismo peso y todas las series completas. Bajar: la última vez salió menos de tres cuartos. */
export function advice(e, logs) {
  const h = history(logs, e.id), a = h.at(-1), b = h.at(-2); if (!a) return null;
  const full = x => x.item.sets.length >= e.reps.length && e.reps.every((r, i) => x.item.sets[i].s === DONE && x.item.sets[i].r >= r), plan = e.reps.reduce((n, r) => n + r, 0), step = e.step || 1;
  const next = e.kg ? Math.max(0, ...(e.kgs || []).filter(k => k != null)) : 0;
  if (e.kg && !a.kg) return { do: 'add', text: 'Anotá el peso para poder aconsejarte.' };
  if (e.kg && next > a.kg) return { do: 'set', text: `Ya lo subiste a ${fmt(next)} kg para la próxima.` };
  if (e.kg && next && next < a.kg) return { do: 'set', text: `Ya lo bajaste a ${fmt(next)} kg para la próxima.` };
  if (a.reps < plan * 0.75) { const by = Math.max(step, Math.round(a.kg * 0.1 / step) * step); return e.kg && a.kg > by ? { do: 'down', by: -by, to: round(a.kg - by), text: `Hiciste ${a.reps} de ${plan} ${e.sec ? 'segundos' : 'repeticiones'}. Si fue por el peso, probá con menos.` } : { do: 'hold', text: 'Primero completá todas las series.' }; }
  if (full(a) && b && full(b) && (!e.kg || b.kg === a.kg)) return e.kg ? { do: 'up', by: step, to: round(a.kg + step), text: `Completaste todo dos veces con ${fmt(a.kg)} kg.` } : { do: 'more', text: `Completaste todo dos veces. Sumá ${e.sec ? '5 segundos' : '1 o 2 repeticiones'}.` };
  if (full(a)) return { do: 'hold', text: 'Te salió completo. Repetilo una vez más y subís.' };
  return { do: 'hold', text: 'Mantené hasta completar todas las series.' };
}
/* qué día del plan acerca más a las 10 series por músculo */
export function bestDay(days, have) {
  let top = null;
  for (const d of days) {
    const add = {}; d.list.forEach(e => { const m = muscle(e); if (m) add[m] = (add[m] || 0) + e.reps.length; });
    const helps = Object.entries(add).map(([m, n]) => ({ m, n: Math.min(n, Math.max(0, GROW - (have[m] || 0))) })).filter(x => x.n).sort((a, b) => b.n - a.n), sum = helps.reduce((n, x) => n + x.n, 0);
    if (sum && (!top || sum > top.sum)) top = { id: d.id, name: d.name, sum, helps };
  }
  return top;
}
