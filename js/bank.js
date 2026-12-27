/* Lee movimientos de extractos: tablas (CSV y Excel) y PDF. Todo pasa en el dispositivo; el archivo no se guarda.
   Devuelve { moves: [{ date, amount, kind: 'in'|'out', note, detail, cat, acct, own }], acct, unsure }. */
import { CATS, guessCat, guessIn, cleanNote, finecoStyle, looksOwn, transferText, merchantKey, norm, pad } from './lib.js';

const MONTHS = ['gen|ene|jan', 'feb', 'mar', 'apr|abr', 'mag|may', 'giu|jun', 'lug|jul', 'ago|aug', 'set|sep', 'ott|oct|okt', 'nov', 'dic|dec|dez'].map(m => m.split('|'));
const DATE = /(?<![\d./-])(\d{4})-(\d{2})-(\d{2})(?!\d)|(?<![\d./-])(\d{1,2})[./-](\d{1,2})[./-](\d{4}|\d{2})(?![\d])|(?<!\d)(\d{1,2})\.?\s+(\p{L}{3,10})\.?,?\s+(\d{4})|(?<!\p{L})(\p{L}{3,9})\s+(\d{1,2}),\s+(\d{4})/u;
export function readDate(v) {
  if (typeof v === 'number') return v > 20000 && v < 80000 ? new Date(Math.round((v - 25569) * 864e5)).toISOString().slice(0, 10) : null; // fecha de Excel
  const m = String(v || '').match(DATE); if (!m) return null;
  let y, mo, d; const byName = s => MONTHS.findIndex(k => k.some(p => norm(s).startsWith(p))) + 1;
  if (m[1]) [y, mo, d] = [m[1], m[2], m[3]]; else if (m[4]) [d, mo, y] = [m[4], m[5], m[6]]; else if (m[7]) [d, mo, y] = [m[7], byName(m[8]), m[9]]; else [mo, d, y] = [byName(m[10]), m[11], m[12]];
  if (+y < 100) y = 2000 + +y;
  return +mo >= 1 && +mo <= 12 && +d >= 1 && +d <= new Date(y, mo, 0).getDate() ? `${y}-${pad(mo)}-${pad(d)}` : null;
}
/* importe con signo; en un extracto el último punto o coma con uno o dos decimales es el decimal */
export function readAmount(v) {
  if (typeof v === 'number') return v;
  const s = String(v ?? '').replace(/[−–]/g, '-').replace(/\s/g, ''); if (!/\d/.test(s)) return null;
  const neg = /^[^\d]*-/.test(s) || /-[^\d]*$/.test(s) || /^\(.*\)$/.test(s), n = s.replace(/[^\d.,]/g, ''), m = n.match(/^(.*)[.,](\d{1,2})$/);
  const x = m ? Number(m[1].replace(/[.,]/g, '') + '.' + m[2]) : Number(n.replace(/[.,]/g, ''));
  return isFinite(x) ? (neg ? -x : x) : null;
}

const ACCOUNTS = [['Revolut', /revolut/i], ['N26', /(?<![a-z0-9])n26(?![a-z0-9])/i], ['Fineco', /fineco/i], ['PayPal', /paypal/i]];
/* huellas propias de cada banco: razón social, código BIC o encabezados de su archivo */
const PRINTS = [['Revolut', /revolut bank|revolut ltd|REVO[A-Z]{2}2\w|started date.*completed date|data di inizio.*data (?:di )?completamento|fecha de inicio.*fecha de finalizaci/i], ['N26', /n26 (?:bank|gmbh|ag|se)|NTSB[A-Z]{2}|partner name.*partner iban|payee.*transaction type.*payment reference/i],
  ['Fineco', /finecobank|fineco bank|FEBIIT|descrizione_completa|moneymap/i], ['PayPal', /paypal \(europe\).*(?:estratto|statement|extracto)/i]];
/* un extracto puede nombrar a otros bancos en sus traspasos: por eso mandan el nombre del archivo, el estilo y las huellas, y recién al final las menciones */
export function findAccount(text, file = '', moves = []) {
  const byFile = ACCOUNTS.find(([, r]) => r.test(file)); if (byFile) return byFile[0];
  if (moves.length && moves.filter(m => finecoStyle(m.detail)).length > moves.length / 4) return 'Fineco';
  const print = PRINTS.filter(([, r]) => r.test(text)); if (print.length === 1) return print[0][0];
  const head = ACCOUNTS.filter(([, r]) => r.test(text.slice(0, 600))); if (head.length === 1) return head[0][0];
  return '';
}
const catByName = s => { const n = norm(s); return n && (Object.keys(CATS).find(k => norm(CATS[k].name) === n) || { supermercado: 'super', 'restaurantes y delivery': 'salidas', 'transporte y viajes': 'transporte', compras: 'compras', vivienda: 'casa' }[n]) || ''; };
/* tipos de ingreso de una planilla propia */
const inByName = (type, note) => { const g = guessIn(note), n = norm(type); return !n ? '' : /venta|persona/.test(n) ? (g === 'i-ventas' ? g : 'i-personas') : guessIn(type); };
function move(date, signed, note, extra = {}) {
  note = String(note || '').replace(/\s+/g, ' ').trim().slice(0, 120);
  const detail = [note, extra.detail].filter(Boolean).join(' ');
  return { date, amount: Math.round(Math.abs(signed) * 100) / 100, kind: signed < 0 ? 'out' : 'in', note, detail, acct: extra.acct || '', own: looksOwn(transferText(detail, signed < 0 ? 'out' : 'in')), cat: signed < 0 ? extra.cat || guessCat(cleanNote(note, 'out')).replace(/^otros$/, '') || guessCat(detail) : guessIn(detail) };
}

/* ---------- tablas ---------- */
const COL = {
  date: [/^(completed date|data completamento|fecha de finalizacion|data operazione|data contabile|booking date|fecha|data|date|datum)\b/, /^(started date|data valuta|value date)/],
  note: [/^descrizione.?completa/, /^(partner name|payee|beneficiario|nome del partner)/, /^(description|descripcion|descrizione|concepto|detalle|causale|name|nome)/],
  amount: [/^(amount|importe|importo|betrag|monto|cantidad)/], out: [/^(uscite|addebiti|dare|money out|denaro in uscita|debito|egreso)/], in: [/^(entrate|accrediti|avere|money in|denaro in entrata|credito|ingreso)/],
  fee: [/^(fee|commissione|comision)/], state: [/^(state|stato|estado)$/], cat: [/^(seccion|categor)/], type: [/^tipo/], acct: [/^(cuenta|conto|account)$/]
};
export function fromTable(sheets, file) {
  const moves = []; let unsure = false;
  for (const { name, rows } of sheets) {
    if (/exclu/i.test(name)) continue;
    let map = null, at = -1;
    for (let r = 0; r < Math.min(rows.length, 40) && !map; r++) {
      const h = rows[r].map(c => norm(c).replace(/_/g, ' ')), m = {};
      for (const k in COL) for (const re of COL[k]) { const i = h.findIndex(x => re.test(x)); if (i >= 0) { m[k] = i; break; } }
      if (m.date != null && (m.amount != null || m.out != null) && (m.note != null || rows[r].length > 3)) { map = m; at = r; }
    }
    if (!map) continue;
    const spent = /gasto|egreso|uscite|spese/i.test(name), found = [];
    for (const row of rows.slice(at + 1)) {
      const date = readDate(row[map.date]); if (!date) continue;
      if (map.state != null && /revert|declin|pending|annull|rifiut|pendiente|fail/i.test(row[map.state])) continue;
      let v = map.amount != null ? readAmount(row[map.amount]) : null;
      if (map.amount == null) { const o = readAmount(row[map.out]), i = map.in != null ? readAmount(row[map.in]) : null; v = o ? -Math.abs(o) : i ? Math.abs(i) : null; }
      if (v != null && map.fee != null) v -= Math.abs(readAmount(row[map.fee]) || 0);
      if (!v) continue;
      if (spent) v = -v;
      let cat = map.cat != null ? catByName(row[map.cat]) : '';
      if (cat === 'transporte' && /viaje/.test(norm(row[map.cat])) && guessCat(row[map.note]) === 'viajes') cat = 'viajes'; // sección que junta las dos cosas
      const mv = move(date, v, row[map.note], { acct: map.acct != null ? String(row[map.acct] || '') : '', cat });
      if (spent && mv.kind === 'in') mv.cat = cat || 'otros'; // un reembolso baja el gasto de su categoría
      const typed = mv.kind === 'in' && map.type != null && /ingreso|entrate/i.test(name) && inByName(row[map.type], mv.note); if (typed) mv.cat = typed;
      mv.sure = !!cat || !!typed; if (map.cat != null || map.acct != null) mv.own = false; // una planilla ya ordenada no trae traspasos mezclados
      found.push(mv);
    }
    if (!spent && map.amount != null && found.length > 3 && !/ingreso|entrate/i.test(name) && found.every(m => m.kind === 'in')) unsure = true;
    moves.push(...found);
  }
  return { moves, unsure, acct: findAccount(sheets.map(s => s.rows.slice(0, 15).flat().join(' ')).join(' '), file, moves) };
}
export function readCsv(text) {
  text = text.replace(/^\uFEFF/, '');
  const first = text.split(/\r?\n/).slice(0, 15).join('\n'), sep = [';', '\t', ','].map(s => [s, first.split(s).length]).sort((a, b) => b[1] - a[1])[0][0];
  const rows = [[]]; let cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true;
    else if (c === sep) { rows[rows.length - 1].push(cell); cell = ''; }
    else if (c === '\n') { rows[rows.length - 1].push(cell.replace(/\r$/, '')); cell = ''; rows.push([]); }
    else cell += c;
  }
  rows[rows.length - 1].push(cell);
  return [{ name: '', rows }];
}

/* un .xlsx es un zip con planillas en XML */
export async function readXlsx(buf) {
  const v = new DataView(buf), u = new Uint8Array(buf), files = {}; let e = buf.byteLength - 22;
  while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('No es un Excel .xlsx.');
  for (let p = v.getUint32(e + 16, true), n = v.getUint16(e + 10, true); n--;) {
    const len = v.getUint16(p + 28, true), name = new TextDecoder().decode(u.subarray(p + 46, p + 46 + len));
    files[name] = { method: v.getUint16(p + 10, true), size: v.getUint32(p + 20, true), at: v.getUint32(p + 42, true) };
    p += 46 + len + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  const read = async name => {
    const f = files[name]; if (!f) return '';
    const s = f.at + 30 + v.getUint16(f.at + 26, true) + v.getUint16(f.at + 28, true), raw = u.subarray(s, s + f.size);
    return f.method === 0 ? new TextDecoder().decode(raw) : new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
  };
  const un = s => s.replace(/<[^>]+>/g, '').replace(/&#(x?)([\da-f]+);/gi, (_, x, n) => String.fromCodePoint(parseInt(n, x ? 16 : 10))).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
  const attr = (s, a) => (s.match(new RegExp(`(?:^|\\s)${a}="([^"]*)"`)) || [])[1];
  const strings = [...(await read('xl/sharedStrings.xml')).matchAll(/<si>([\s\S]*?)<\/si>/g)].map(m => un(m[1]));
  const rels = Object.fromEntries([...(await read('xl/_rels/workbook.xml.rels')).matchAll(/<Relationship\s([^>]*)>/g)].map(m => [attr(m[1], 'Id'), attr(m[1], 'Target').replace(/^\/?(xl\/)?/, 'xl/')]));
  const out = [];
  for (const m of (await read('xl/workbook.xml')).matchAll(/<sheet\s([^>]*)>/g)) {
    const xml = await read(rels[attr(m[1], 'r:id')]), rows = [];
    for (const r of xml.matchAll(/<row[^>]*?(?:\/>|>([\s\S]*?)<\/row>)/g)) {
      const row = [];
      for (const c of (r[1] || '').matchAll(/<c\s([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const col = [...attr(c[1], 'r').replace(/\d/g, '')].reduce((n, l) => n * 26 + l.charCodeAt(0) - 64, 0) - 1, t = attr(c[1], 't'), val = ((c[2] || '').match(/<v[^>]*>([\s\S]*?)<\/v>/) || [])[1];
        row[col] = t === 's' ? strings[val] : t === 'inlineStr' ? un(c[2]) : t === 'str' ? un(val || '') : val == null ? '' : Number(val);
      }
      rows.push(Array.from(row, x => x ?? ''));
    }
    out.push({ name: un(attr(m[1], 'name')), rows });
  }
  return out;
}

/* ---------- PDF ---------- */
const MONEY = /^[-+−–]?\s?[€$£]?\s?[-+−–]?\s?(?:\d{1,3}(?:[.,' ]\d{3})+|\d+)[.,]\d{2}\s?(?:€|EUR|\$|£)?\s?[-+−–]?$/;
const HEAD = { out: /^(uscite|addebiti|dare|denaro in uscita|in uscita|money out|dinero saliente|importo in uscita)/, in: /^(entrate|accrediti|avere|denaro in entrata|in entrata|money in|dinero entrante|importo in entrata)/, bal: /^(saldo|balance)$/ };
const SKIP = /^(saldo|totale|total|balance|giacenza|riporto)\b/i;
const VAGUE = /^(pagamento|pag\.?|visa|mastercard|carta|bonifico|sepa|addebito|accredito|prelievo|pos|transazione|operazione|card payment)\b/i;
export function fromPdf(items, file) {
  const lines = [], all = [...items].sort((a, b) => a.p - b.p || a.y - b.y || a.x - b.x);
  for (const i of all) { const l = lines[lines.length - 1]; if (l && l.p === i.p && Math.abs(l.y - i.y) < 3) l.items.push(i); else lines.push({ p: i.p, y: i.y, items: [i] }); }
  let cols = null, last = null, unsigned = 0, signed = 0; const found = [];
  for (const l of lines) {
    l.items.sort((a, b) => a.x - b.x);
    // junto los pedazos que son una misma palabra o celda
    const cells = [];
    for (const i of l.items) { const c = cells[cells.length - 1]; if (c && i.x - (c.x + c.w) < 4) { c.s += (i.x - (c.x + c.w) > 0.8 && !/\s$/.test(c.s) ? ' ' : '') + i.s; c.w = i.x + i.w - c.x; } else cells.push({ ...i }); }
    const heads = {};
    for (const c of cells) for (const k in HEAD) if (HEAD[k].test(norm(c.s))) heads[k] = { l: c.x, r: c.x + c.w };
    if (heads.out && heads.in) { cols = heads; last = null; continue; }
    const text = cells.map(c => c.s.trim()).join(' '), amounts = [], words = []; let date = null;
    for (const c of cells) {
      let s = c.s.trim();
      if (MONEY.test(s) && !readDate(s)) { amounts.push({ ...c, s }); continue; }
      const tail = s.match(/^(.*\S)\s+([-+−–]?\s?[€$£]?\d[\d.,']*[.,]\d{2}\s?(?:€|EUR)?)$/);
      if (tail && cells.length < 3 && !readDate(tail[2])) { amounts.push({ ...c, s: tail[2] }); s = tail[1]; }
      const d = readDate(s); if (d) { date = date || d; s = s.replace(new RegExp(DATE, 'gu'), ' ').trim(); }
      if (s) words.push(s);
    }
    if (date && amounts.length && !SKIP.test(words[0] || '')) {
      let v = null;
      if (cols) {
        for (const a of amounts) {
          const far = k => cols[k] ? Math.min(Math.abs(cols[k].l - a.x), Math.abs(cols[k].r - a.x - a.w), Math.abs((cols[k].l + cols[k].r - 2 * a.x - a.w) / 2)) : Infinity;
          const k = ['out', 'in', 'bal'].sort((p, q) => far(p) - far(q))[0];
          if (k !== 'bal' && v == null) v = (k === 'out' ? -1 : 1) * Math.abs(readAmount(a.s));
        }
      } else { const s = amounts[0].s; v = readAmount(s); if (/[-+−–]/.test(s)) signed++; else unsigned++; }
      if (!v) { last = null; continue; }
      last = { date, v, note: words.join(' '), more: [] , y: l.y, p: l.p }; found.push(last);
    } else if (last && !date && !amounts.length && last.p === l.p && l.y - last.y < 16 && last.more.length < 3) { last.more.push(text); last.y = l.y; } else if (last && amounts.length) last = null;
  }
  const unsure = !cols && !signed && unsigned > 0;
  const moves = found.map(f => { const more = f.more.join(' '), note = !f.note || VAGUE.test(f.note) ? `${f.note} ${more}` : f.note; return move(f.date, unsure ? -f.v : f.v, note, { detail: note === f.note ? more : '' }); });
  return { moves, unsure, acct: findAccount(items.map(i => i.s).join(' '), file, moves) };
}

export async function readStatement(file) {
  const buf = await file.arrayBuffer(), sig = new TextDecoder('latin1').decode(buf.slice(0, 5));
  if (sig === '%PDF-') { const { pdfItems } = await import('./schedule.js'); return fromPdf(await pdfItems(buf), file.name); }
  if (sig.startsWith('PK')) return fromTable(await readXlsx(buf), file.name);
  if (/\.xls$/i.test(file.name)) throw new Error('Ese Excel es del formato viejo (.xls). Abrilo y guardalo como .xlsx o CSV.');
  let text = new TextDecoder().decode(buf); if (text.includes('\uFFFD')) text = new TextDecoder('windows-1252').decode(buf);
  return fromTable(readCsv(text), file.name);
}
