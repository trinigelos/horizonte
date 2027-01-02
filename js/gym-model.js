/* Lógica del gym, sin pantalla: plan inicial, series y pesos */
export const PENDING = 0, DONE = 1, SKIP = 2;
export const id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const ex = (name, block, sets, reps, o = {}) => ({ id: id(), name, block, reps: Array.isArray(reps) ? reps : Array(sets).fill(reps), vary: Array.isArray(reps), sec: false, side: false, kg: true, step: 1, note: '', ...o });
const band = { kg: false }, side = { kg: false, side: true };

export const seed = () => ({
  v: 1, tab: 0, cur: {}, log: [], days: [
    { id: id(), name: 'Día 1', note: 'Alterná los dos ejercicios de cada bloque y descansá 60-90 segundos entre vueltas.', list: [
      ex('Camilla de cuádriceps', 'A', 4, 12), ex('Camilla de abductores', 'A', 4, 12),
      ex('Apertura mariposa (pecho)', 'B', 4, 12), ex('Tríceps con elástico', 'B', 4, 16, band),
      ex('Remo T', 'C', 4, [12, 12, 10, 10]), ex('Escápulas con elástico', 'C', 3, 15, band)] },
    { id: id(), name: 'Día 2', note: 'Bloque A: terminá el peso muerto, con 2 minutos entre series, y después pasá a la prensa.', list: [
      ex('Peso muerto', 'A', 4, 12), ex('Prensa (peso moderado)', 'A', 4, 10),
      ex('Polea al pecho (jalón)', 'B', 4, 12), ex('Bíceps con mancuernas', 'B', 4, 12),
      ex('Press militar con mancuernas', 'C', 4, 12), ex('Trapecio con mancuernas', 'C', 4, 12)] },
    { id: id(), name: 'Zona media', note: 'Al final del entrenamiento, dos veces por semana: una vez cada opción. Nunca antes del peso muerto.', list: [
      ex('Semiestocada con rotación', 'Opción 1: rotación y estabilidad', 3, 10, side), ex('Press Pallof, pies paralelos', 'Opción 1: rotación y estabilidad', 3, 12, side),
      ex('Diagonal hacia arriba con rotación, arrodillada', 'Opción 1: rotación y estabilidad', 3, 10, side),
      ex('Puente con peso', 'Opción 2: fuerza, en el piso', 3, 12), ex('Espinales', 'Opción 2: fuerza, en el piso', 3, 15, band),
      ex('Oblicuos laterales en el piso', 'Opción 2: fuerza, en el piso', 3, 15, side), ex('Plancha Copenhague, apoyo en rodilla', 'Opción 2: fuerza, en el piso', 3, 20, { ...side, sec: true })] }
  ]
});

const round = n => Math.round(n * 100) / 100;
export const fmt = n => n == null ? '' : String(round(n)).replace('.', ',');
export function parseKg(s) { const t = String(s).trim().replace(',', '.'); if (!t) return null; const n = Number(t); return Number.isFinite(n) && n >= 0 && n < 1000 ? round(n) : undefined; }

/* Una serie pendiente sigue a la anterior más una diferencia (d). Al marcarla, su peso queda fijo (kg). */
export function weight(sets, i) {
  if (i < 0) return null;
  const s = sets[i]; if (s.kg != null) return s.kg;
  const prev = weight(sets, i - 1);
  return prev == null ? (s.d ? Math.max(0, round(s.d)) : null) : Math.max(0, round(prev + (s.d || 0)));
}
export function setWeight(sets, i, v) {
  const s = sets[i], prev = weight(sets, i - 1);
  if (v == null) { s.kg = null; s.d = 0; } else if (i === 0 || s.s !== PENDING || prev == null) s.kg = v; else { s.kg = null; s.d = round(v - prev); }
}
export const bump = (sets, i, by) => setWeight(sets, i, Math.max(0, round((weight(sets, i) ?? 0) + by)));
/* un toque: hecha; otro: no la hice; otro: pendiente */
export function mark(sets, i) {
  const s = sets[i], w = weight(sets, i), prev = weight(sets, i - 1);
  s.s = (s.s + 1) % 3;
  if (s.s !== PENDING) s.kg = w; else if (i > 0 && prev != null && w != null) { s.kg = null; s.d = round(w - prev); }
}
/* la última vez que se hizo ese ejercicio */
export const last = (log, exId) => { for (let i = log.length - 1; i >= 0; i--) { const it = log[i].items.find(x => x.id === exId && x.sets.some(s => s.s === DONE)); if (it) return { date: log[i].date, sets: it.sets }; } return null; };
/* series nuevas: repeticiones del plan y los últimos pesos anotados (kgs), se haya terminado o no el entrenamiento */
export function fresh(e, log) {
  const old = last(log, e.id)?.sets || [], sets = [];
  e.reps.forEach((r, i) => {
    sets.push({ r, kg: null, d: 0, s: PENDING }); if (!e.kg) return;
    const v = e.kgs?.[i] ?? old[i]?.kg; if (v != null) setWeight(sets, i, v);
  });
  return sets;
}
/* si cambia la cantidad de series del plan, las de hoy la siguen sin perder lo hecho */
export function fit(sets, e) {
  while (sets.length < e.reps.length) sets.push({ r: e.reps[sets.length], kg: null, d: 0, s: PENDING });
  sets.length = e.reps.length; return sets;
}
export const target = e => `${e.reps.length} × ${[...new Set(e.reps)].join('/')}${e.sec ? ' s' : ''}${e.side ? ' por lado' : ''}`;
/* lo que se guarda al terminar */
export function close(cur, day) {
  const items = day.list.filter(e => cur.ex[e.id]?.some(s => s.s !== PENDING)).map(e => ({ id: e.id, name: e.name, sec: e.sec, sets: cur.ex[e.id].map((s, i) => ({ r: s.r, kg: e.kg ? weight(cur.ex[e.id], i) : null, s: s.s })) }));
  return items.length ? { id: id(), date: cur.date, day: day.name, items } : null;
}
export const setText = s => s.s === DONE ? (s.kg != null ? `${s.r}×${fmt(s.kg)}` : String(s.r)) : '—';
/* tiempo de pausa escrito a mano: "75" son segundos, "3" son minutos, "1:30" (o "1,30") es minuto y medio */
export function parseTime(s) {
  const m = String(s).trim().match(/^(\d{1,3})(?:[:.,](\d{1,2}))?$/); if (!m) return 0;
  const a = +m[1], n = m[2] != null ? a * 60 + +m[2].padEnd(2, '0') : a <= 10 ? a * 60 : a; return n > 0 && n <= 3600 ? n : 0;
}
export const clock = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
