/* Lee una planilla semanal (días en columnas, fechas como "20-lug") a partir de los textos de un PDF y su posición.
   Recibe [{ s, x, y, w, p }] y devuelve [{ date, time, end, title, notes, match }]. */
import { pad, ymd, norm } from './lib.js';

const MONTHS = ['gen|ene|jan', 'feb', 'mar', 'apr|abr', 'mag|may', 'giu|jun', 'lug|jul', 'ago|aug', 'set|sett|sep|sept', 'ott|oct', 'nov', 'dic|dec'].map(m => m.split('|'));
const DAYS = ['dom|sun', 'lun|mon', 'mar|tue', 'mer|mie|wed', 'gio|jue|thu', 'ven|vie|fri', 'sab|sat'].map(d => d.split('|'));
const monthOf = s => MONTHS.findIndex(m => m.some(k => norm(s) === k || (k.length === 3 && norm(s).length > 4 && norm(s).startsWith(k))));
const dayOf = s => /^[a-z]{3,10}$/.test(norm(s)) ? DAYS.findIndex(d => d.some(k => norm(s).startsWith(k))) : -1;
const mid = i => i.x + i.w / 2;
const RANGE = /\(?\s*(\d{1,2})[:.](\d{2})\s*[-–]\s*(\d{1,2})[:.](\d{2})\s*\)?/, ONE = /^\(?\s*(?:h|ore|alle)?\s*(\d{1,2})[:.](\d{2})\s*\)?$/i;
function timeOf(s) {
  const r = s.match(RANGE), o = !r && s.match(ONE), m = r || o;
  return m && +m[1] < 24 && +m[2] < 60 ? { time: `${pad(m[1])}:${m[2]}`, end: r && +m[3] < 24 ? `${pad(m[3])}:${m[4]}` : '', rest: s.replace(m[0], '').trim() } : null;
}
function dateOf(s) {
  const m = s.trim().match(/^(\d{1,2})\s?[-/. ]\s?(\p{L}{3,10}|\d{1,2})\.?$/u); if (!m) return null;
  const month = /\d/.test(m[2]) ? +m[2] - 1 : monthOf(m[2]);
  return month >= 0 && month < 12 && +m[1] >= 1 && +m[1] <= 31 ? { d: +m[1], m: month } : null;
}
const MATCH = /contrappost|partita|amichevole|partido|\bvs\b/i;
const TRAINING = /prehab|attivazione|palestra|collettivo|rugby|allenamento|entrenamiento|gimnasio/i;

export function readSchedule(items, today) {
  const events = [], pages = [...new Set(items.map(i => i.p))];
  let heads = [];
  for (const p of pages) {
    const page = items.filter(i => i.p === p && i.s.trim()), lines = [];
    for (const i of [...page].sort((a, b) => a.y - b.y)) { const l = lines[lines.length - 1]; if (l && Math.abs(l.y - i.y) < 3) l.items.push(i); else lines.push({ y: i.y, items: [i] }); }
    const named = lines.find(l => l.items.filter(i => dayOf(i.s) >= 0).length >= 4);
    if (named) heads = named.items.filter(i => dayOf(i.s) >= 0).map(i => ({ x: mid(i), day: dayOf(i.s) }));
    const rows = lines.map(l => ({ y: l.y, cols: l.items.map(i => ({ x: mid(i), ...dateOf(i.s) })).filter(c => c.d).sort((a, b) => a.x - b.x) })).filter(r => r.cols.length >= 3);
    rows.forEach((row, n) => {
      const cols = row.cols, gap = Math.min(...cols.slice(1).map((c, i) => c.x - cols[i].x));
      const year = pickYear(cols, heads, gap, today), top = row.y + 2, bottom = rows[n + 1] ? rows[n + 1].y - 2 : row.y + 40 * 12;
      const block = page.filter(i => i.y > top && i.y < bottom), left = cols[0].x - gap / 2;
      const slots = block.filter(i => mid(i) < left).map(i => ({ y: i.y, ...timeOf(i.s) })).filter(s => s.time).sort((a, b) => a.y - b.y);
      cols.forEach((c, ci) => {
        const from = ci ? (cols[ci - 1].x + c.x) / 2 : left, to = cols[ci + 1] ? (cols[ci + 1].x + c.x) / 2 : c.x + gap / 2 + 20;
        const cell = block.filter(i => mid(i) >= from && mid(i) < to).sort((a, b) => a.y - b.y || a.x - b.x), rowsIn = [];
        for (const i of cell) { const l = rowsIn[rowsIn.length - 1]; if (l && Math.abs(l.y - i.y) < 3) l.s += (/\s$/.test(l.s) ? '' : ' ') + i.s; else rowsIn.push({ y: i.y, s: i.s }); }
        const groups = new Map();
        for (const l of rowsIn) { const k = Math.max(0, slots.findLastIndex(s => s.y <= l.y + 3)); groups.set(k, [...(groups.get(k) || []), l.s.replace(/\s+/g, ' ').trim()]); }
        const date = ymd(new Date(year + (c.m < cols[0].m ? 1 : 0), c.m, c.d));
        for (const [k, raw] of groups) {
          let when = slots[k] || { time: '', end: '' }; const text = [];
          for (const s of raw) { const t = timeOf(s); if (t) { when = t; if (t.rest) text.push(t.rest); } else text.push(s); }
          if (!text.length) continue;
          const match = MATCH.test(text.join(' ')), own = raw.some(s => timeOf(s));
          if (match && !own) when = { time: '', end: '' }; // el horario de entrenamiento no es el del partido
          const title = match ? game(text.join(' ')) : text.length > 1 && text.some(s => TRAINING.test(s)) ? 'Entrenamiento' : nice(text[0]);
          events.push({ date, time: when.time, end: when.end, title, notes: match || text.length === 1 ? '' : text.join('\n'), match });
        }
      });
    });
  }
  return events.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
}
const game = s => { const r = s.split(/\bvs\b\.?/i)[1]; return r && r.trim() ? 'Partido vs ' + r.trim().toLowerCase().replace(/(^|\s)\p{L}/gu, c => c.toUpperCase()) : nice(s); };
const nice = s => /[a-z]/.test(s) ? s : s[0] + s.slice(1).toLowerCase();
/* el PDF no trae el año: es el que hace coincidir la fecha con su día de la semana, el más cercano a hoy */
function pickYear(cols, heads, gap, today) {
  const y = +today.slice(0, 4), c = cols[0], h = heads.find(k => Math.abs(k.x - c.x) < gap / 2);
  return [y - 1, y, y + 1].map(v => ({ v, far: Math.abs(new Date(v, c.m, c.d) - new Date(today)), ok: !h || new Date(v, c.m, c.d).getDay() === h.day }))
    .sort((a, b) => b.ok - a.ok || a.far - b.far)[0].v;
}

/* textos de un PDF con su posición; pdf.js se baja recién cuando hace falta */
export async function pdfItems(bytes) {
  const pdf = await import('../vendor/pdf.js');
  pdf.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdf.worker.js', import.meta.url).href;
  const task = pdf.getDocument({ data: new Uint8Array(bytes), isEvalSupported: false }), out = [];
  try {
    const doc = await task.promise;
    for (let p = 1; p <= Math.min(doc.numPages, 60); p++) {
      const page = await doc.getPage(p), h = page.view[3];
      for (const i of (await page.getTextContent()).items) if (i.str && i.str.trim()) out.push({ s: i.str, x: i.transform[4], y: h - i.transform[5], w: i.width, p });
    }
  } finally { task.destroy(); }
  return out;
}
