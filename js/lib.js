/* Lógica pura de Horizonte: fechas, captura en lenguaje natural, rachas y combinación de datos.
   No toca el DOM ni la red, así se puede probar con `npm test`. */

export const pad = n => String(n).padStart(2, '0');
export const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseD = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (s, n) => { const d = parseD(s); d.setDate(d.getDate() + n); return ymd(d); };
export const mondayOf = s => addDays(s, -((parseD(s).getDay() + 6) % 7));
export const daysBetween = (a, b) => Math.round((parseD(b) - parseD(a)) / 864e5);
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
export const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;

export const DOW = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
export const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

/* suma meses sin desbordar: 31 de enero + 1 mes = 28/29 de febrero */
export function addMonths(s, n, day) {
  const d = parseD(s), want = day || d.getDate();
  const last = new Date(d.getFullYear(), d.getMonth() + n + 1, 0);
  return ymd(new Date(last.getFullYear(), last.getMonth(), Math.min(want, last.getDate())));
}
export const REPEATS = { '': 'No se repite', daily: 'Todos los días', weekly: 'Todas las semanas', monthly: 'Todos los meses' };
export function nextDate(task) {
  if (task.repeat === 'daily') return addDays(task.date, 1);
  if (task.repeat === 'weekly') return addDays(task.date, 7);
  if (task.repeat === 'monthly') return addMonths(task.date, 1, task.day);
  return null;
}

/* próxima vez que cae una fecha importante (las anuales se repiten; 29/2 pasa al 28) */
export function occurrence(item, today) {
  if (!item.yearly) return item.date;
  const [, m, d] = item.date.split('-').map(Number);
  const inYear = y => ymd(new Date(y, m - 1, Math.min(d, new Date(y, m, 0).getDate())));
  const y = Number(today.slice(0, 4)), here = inYear(y);
  return here >= today ? here : inYear(y + 1);
}

/* ---------- plata ---------- */
export const CATS = {
  super: { name: 'Supermercado', words: 'super supermercado verduleria carniceria panaderia almacen mercado comida coop conad lidl esselunga despar carrefour pam aldi eurospin penny iper ipercoop superstore gigante crai sigma famila market macelleria' },
  casa: { name: 'Vivienda y servicios', words: 'alquiler affitto canone luz gas agua internet expensas casa telefono iren enel eni hera a2a plenitude immobiliare condominio' },
  hogar: { name: 'Hogar', words: 'materasso materassi mueble muebles ferreteria ikea colchon brico leroy bricocenter' },
  transporte: { name: 'Transporte', words: 'aspit seta tep nafta tren bus colectivo taxi uber subte auto peaje estacionamiento trenitalia italo flixbus autostrada autostrade telepass easypark dott ridemovi carburanti distributore q8 tamoil parking' },
  viajes: { name: 'Viajes', words: 'viaje viajes viaggio viaggi vuelo vuelos volo voli pasaje pasajes ryanair easyjet wizz wizzair vueling volotea booking airbnb hotel hostel albergo aeropuerto aeroporto airport' },
  salidas: { name: 'Restaurantes y delivery', words: 'caffe caffetteria tabaccheria cafe bar restaurante ristorante trattoria pizzeria piadineria cena almuerzo pizza birra cerveza helado gelateria glovo deliveroo sushi kebab autogrill mcdonald burger' },
  ocio: { name: 'Deporte y ocio', words: 'ski cine cinema teatro piscina palestra gimnasio decathlon entradas ticketone museo' },
  salud: { name: 'Salud', words: 'farmacia medico dentista dentistico remedio remedios psicologa psico terapia parafarmacia ospedale ausl' },
  compras: { name: 'Compras', words: 'ropa zapatillas zapatos regalo libro amazon amzn zara shein vinted bershka nike adidas primark' },
  subs: { name: 'Suscripciones y teléfono', words: 'anthropic claude netflix spotify google icloud apple prime ionos vodafone lycamobile iliad tim windtre fastweb lightroom adobe openai disney' },
  lujos: { name: 'Lujos', words: 'lujo lujos' },
  amelie: { name: 'Amelie', words: 'amelie' },
  otros: { name: 'Otros', words: '' }
};
export function guessCat(text) {
  const words = norm(text).split(/[^a-z0-9]+/);
  if (/\bamelie\b/.test(norm(text))) return 'amelie';
  if (/\blujos?\b/.test(norm(text))) return 'lujos';
  if (/amazon prime|prime video/.test(norm(text))) return 'subs';
  if (/materass/.test(norm(text))) return 'hogar';
  for (const [id, c] of Object.entries(CATS)) if (c.words.split(' ').some(w => w && words.includes(w))) return id;
  return 'otros';
}
/* de dónde viene un ingreso; el orden importa al adivinar */
export const INCOME = {
  'i-sueldo': { name: 'Sueldo', words: 'sueldo stipendio salario competenze nomina salary honorarios' },
  'i-premio': { name: 'Premios y extras', words: 'premio premios bonus bono aguinaldo' },
  'i-reint': { name: 'Reintegros y depósitos', words: 'rimborso rimborsi reembolso reintegro devolucion deposito refund' },
  'i-regalo': { name: 'Regalos', words: 'regalo regalos cumpleanos' },
  'i-ventas': { name: 'Ventas', words: 'venta ventas pedido pedidos torta tortas alfajor alfajores medialuna medialunas huevo huevos' },
  'i-alquiler': { name: 'Alquiler', words: 'alquiler affitto' },
  'i-amelie': { name: 'Amelie', words: 'amelie' },
  'i-personas': { name: 'Transferencias de personas', words: 'transferencia bonifico transfer' },
  'i-otros': { name: 'Otros ingresos', words: '' }
};
export function guessIn(text) {
  const words = norm(text).split(/[^a-z0-9]+/);
  return Object.keys(INCOME).find(k => INCOME[k].words.split(' ').some(w => w && words.includes(w))) || (party(text, 'in') ? 'i-personas' : 'i-otros');
}
/* modo: por dónde entró o salió la plata */
export const PAY = ['Efectivo', 'Fineco', 'N26', 'Revolut', 'PayPal'];
export function payName(s) {
  s = String(s || '').trim(); const n = norm(s);
  return /^(efectivo|cash|contado|contanti)$/.test(n) ? 'Efectivo' : PAY.find(p => norm(p) === n) || s;
}
const PAY_RX = /(?:^|\s)(?:(?:en|con|por|de|a|al)\s+)?(efectivo|cash|fineco|n26|revolut|paypal)(?=$|[\s.,;])/i;
export const merchantKey = s => norm(s).replace(/\(.*?\)/g, ' ').replace(/[\d*#./,:-]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40);

/* un bonifico dice quién manda (ordinante) y quién recibe (beneficiario); el PDF puede cortar esas palabras con un espacio */
const flex = w => [...w].map(c => c === ' ' ? '\\s+' : c === '-' ? '\\s?-\\s?' : c).join('\\s?');
const ORDER = `(?:${flex('ordinante')}|ord)`, PAYEE = `(?:${flex('beneficiario')}|ben)`;
const LABEL = `(?:${flex('banca')}\\s+${ORDER}|${ORDER}|${PAYEE}|dt\\s?-\\s?ord|${flex('info-cli')}|${flex('data')}\\s+(?:${flex('accredito')}|${flex('inserimento')}|ord)|${flex('causale')}|${flex('iban')}|ins|da|${flex('canale')}|${flex('transid')}|trn|cro)`;
const side = who => new RegExp(`(?:^|\\s)(?<!banca\\s)(?<!-\\s?)${who}\\s*:\\s*(.+?)(?=\\s+${LABEL}\\s*:|$)`, 'i');
const FROM = side(ORDER), TO = side(PAYEE);
/* la otra persona: quien manda si la plata entra, quien recibe si sale */
export function party(s, kind) {
  s = String(s || '').replace(/\s+/g, ' ').trim(); const from = s.match(FROM)?.[1], to = s.match(TO)?.[1];
  return (from && to ? (kind === 'out' ? to : from) : from || to || '').trim();
}
/* lo que hay que mirar para saber si es un traspaso */
export const transferText = (s, kind) => party(s, kind) || String(s || '');
/* lo que el banco agrega alrededor del nombre: tarjeta, fecha, IBAN, número de operación */
export function cleanNote(s, kind) {
  s = String(s || '').replace(/\s+/g, ' ').trim(); const raw = s, who = party(s, kind);
  if (who) return who;
  s = s.replace(/^(?:to|from)\s+(?=\S)/i, '');
  if (/\s(?:carta n\.|data operazione)/i.test(s)) s = s.replace(/\s+(?:carta n\.|data operazione).*$/i, '').replace(/\s+[A-Z]{2}$/, '').replace(/[\s-]+$/, '');
  return s || raw;
}
/* así escribe Fineco los movimientos, aunque el archivo no diga el nombre del banco */
export const finecoStyle = s => /carta n\.\s*\*+\s*\d+\s+data operazione|\bins\s*:.*\bda\s*:.*\btransid\s*:|\bdata inserime ?nto\s*:.*\bcanale\s*:|^ordinante\s*:.*\bbanca ordinante\s*:|^ord\s*:.*\bdt-ord\s*:/i.test(String(s || '').replace(/\s+/g, ' '));

/* ---------- traspasos: plata que pasa entre cuentas de la casa; no es gasto ni ingreso ---------- */
const FEE = /\b(fee|plan|premium|metal|abbonamento|canone|comision|commissione|cuota)\b/;
const BANKS = '(?:revolut|n26|fineco(?:bank)?)';
// solo si nombra la cuenta de destino u origen ("bonifico verso N26"), no si el banco aparece de casualidad
const MOVE = '\\b(?:bonifico|transfer|trasferimento|transferencia|retiro|prelievo|deposito|versamento)', TOWARD = '(?:istantaneo |sepa )?(?:verso|a|al|su|sul|to|para|hacia|da|dal|from|desde) (?:il |mi |mio |conto |cuenta )*';
const OWN = new RegExp(['giroconto', 'top.?up', 'ricarica (?:conto|da|di|con|tramite|apple|google)', 'traspaso', 'entre cuentas', `${MOVE} ${TOWARD}${BANKS}\\b`, `^${BANKS}\\b`,
  `${MOVE} ${TOWARD}paypal\\b`, 'bank deposit to pp', 'general withdrawal', 'transfer to bank', '(?:trasferimento|transferencia|retiro|prelievo).{0,20}(?:conto|cuenta) bancari'].join('|'));
export const looksOwn = text => { const t = norm(text); return OWN.test(t) && !FEE.test(t); };
/* versiones anteriores marcaban como traspaso a cualquiera que nombrara un banco ("Bonifico Laura Bianchi Revolut Bank") */
const LAX = new RegExp(`\\b(?:bonifico|transfer|trasferimento|transferencia|payment|pagamento|retiro|prelievo|deposito|versamento|aggiunta)\\b.{0,25}\\b(?:${BANKS}|paypal)\\b`);
export const staleOwn = text => LAX.test(norm(text)) && !looksOwn(text);
/* nombres: lista de nombres completos; tienen que estar todas las palabras, en cualquier orden */
export function isNamed(text, names) {
  const words = norm(text).split(/[^a-z0-9]+/);
  return names.some(n => { const ws = norm(n).split(/[^a-z0-9]+/).filter(Boolean); return !!ws.length && ws.join('').length > 3 && ws.every(w => words.some(x => x === w || (ws.length === 1 && x.startsWith(w)))); });
}
export const splitNames = s => {
  const xs = String(s || '').split(/[,;\n\/&+]+|\s+(?:y|e|and)\s+/i).map(x => x.trim()).filter(Boolean), ws = xs.length === 1 ? xs[0].split(/\s+/) : [];
  return ws.length === 4 ? [ws.slice(0, 2).join(' '), ws.slice(2).join(' ')] : xs; // dos nombres y apellidos sin la coma
};
/* la otra punta de un traspaso: mismo importe, sentido contrario, otra cuenta, hasta 3 días; solo si hay una única candidata */
export function otherEnd(m, list) {
  const place = x => `${norm(payName(x.acct))}|${x.who || ''}`;
  const cs = list.filter(x => x !== m && x.id !== m.id && x.kind !== m.kind && x.amount === m.amount && x.acct && m.acct && place(x) !== place(m) && Math.abs(daysBetween(x.date, m.date)) <= 3);
  return cs.some(x => x.own) || cs.length !== 1 ? null : cs[0];
}

/* "1.250,50", "1250.5" y "1,250.50" → número */
export function parseAmount(s) {
  s = String(s).replace(/[^\d.,]/g, '');
  const dec = Math.max(s.lastIndexOf(','), s.lastIndexOf('.'));
  if (dec < 0) return Number(s) || 0;
  const tail = s.length - dec - 1, seps = s.replace(/\d/g, '');
  const thousands = tail === 3 && new Set(seps).size === 1;
  if (thousands) return Number(s.replace(/[.,]/g, '')) || 0;
  return Number(s.slice(0, dec).replace(/[.,]/g, '') + '.' + s.slice(dec + 1)) || 0;
}

/* ---------- captura rápida ---------- */
const L = '(?<![\\p{L}\\d])', R = '(?![\\p{L}\\d])';
const rx = body => new RegExp(L + '(?:' + body + ')' + R, 'iu');

/* meses en español (enteros o abreviados) y en italiano */
const MONTH_RX = [...MONTHS, 'setiembre', 'gennaio', 'febbraio', 'aprile', 'maggio', 'giugno', 'luglio', 'settembre', 'ottobre', 'dicembre', 'ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'sep', 'oct', 'nov', 'dic'].join('|');
const IT = { gen: 1, mag: 5, giu: 6, lug: 7, set: 9, ott: 10 };
const monthNo = w => { const k = norm(w).slice(0, 3); return IT[k] || MONTHS.findIndex(x => x.startsWith(k)) + 1; };
const STREETS = 'via|viale|piazza|piazzale|vicolo|calle|avenida|avda\\.?|av\\.?|plaza|corso|largo|paseo|strada';

function takeDate(text, today) {
  let date = null, repeat = '';
  const take = (re, fn) => {
    if (date) return;
    const m = text.match(re); if (!m) return;
    const r = fn(m); if (!r) return;
    date = r; text = text.replace(m[0], ' ');
  };
  const dayIdx = w => DOW.findIndex(d => norm(d) === norm(w).replace(/^(sabado|domingo)s$/, '$1'));
  const dow = 'lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bados?|domingos?';
  const upcoming = w => { const i = dayIdx(w), t = parseD(today).getDay(); return addDays(today, ((i - t + 7) % 7) || 7); };
  const valid = (y, m, d) => m >= 1 && m <= 12 && d >= 1 && d <= new Date(y, m, 0).getDate();
  const dayMonth = (d, m, y) => {
    d = +d; m = +m;
    let yy = y ? (+y < 100 ? 2000 + +y : +y) : +today.slice(0, 4);
    if (!valid(yy, m, d)) return null;
    let r = `${yy}-${pad(m)}-${pad(d)}`;
    if (!y && r < today) { if (!valid(yy + 1, m, d)) return null; r = `${yy + 1}-${pad(m)}-${pad(d)}`; }
    return r;
  };

  let m;
  if ((m = text.match(rx('todos los d[ií]as|cada d[ií]a')))) { repeat = 'daily'; text = text.replace(m[0], ' '); }
  else if ((m = text.match(rx('todos los meses|cada mes')))) { repeat = 'monthly'; text = text.replace(m[0], ' '); }
  else if ((m = text.match(rx('todas las semanas|cada semana')))) { repeat = 'weekly'; text = text.replace(m[0], ' '); }
  else if ((m = text.match(rx(`(?:todos los|cada) (${dow})`)))) {
    repeat = 'weekly'; date = parseD(today).getDay() === dayIdx(m[1]) ? today : upcoming(m[1]); text = text.replace(m[0], ' ');
  }
  take(rx('pasado ma[ñn]ana'), () => addDays(today, 2));
  take(rx('en (\\d{1,3}) d[ií]as?'), x => addDays(today, +x[1]));
  take(rx('en (una|\\d{1,2}) semanas?'), x => addDays(today, 7 * (x[1].toLowerCase() === 'una' ? 1 : +x[1])));
  // "20 de enero", "20 enero", "martes 20 ene 2027"; no confunde calles como "Via 25 Aprile"
  const lead = `(?:(?:el |este )?(?:${dow}),? )?(?:el )?(?:d[ií]a )?`;
  take(rx(`(?<!(?:${STREETS}) )${lead}(\\d{1,2})[°º]? (?:de )?(${MONTH_RX})\\.?(?:(?: del?)? (\\d{4})(?!\\d))?`), x => dayMonth(x[1], monthNo(x[2]), x[3]));
  take(rx(`${lead}(\\d{1,2})/(\\d{1,2})(?:/(\\d{4}|\\d{2}))?`), x => dayMonth(x[1], x[2], x[3]));
  take(rx('(?:el )?d[ií]a (\\d{1,2})|el (\\d{1,2})(?=\\s*(?:$|[,.;]|en |con ))'), x => { const n = +(x[1] || x[2]), first = today.slice(0, 7) + '-01'; for (let i = 0; i < 3; i++) { const ym = addMonths(first, i).slice(0, 7), r = `${ym}-${pad(n)}`; if (r >= today && valid(+ym.slice(0, 4), +ym.slice(5), n)) return r; } return null; });
  take(rx(`(?:el |este |pr[oó]ximo |el pr[oó]ximo )?(${dow})`), x => upcoming(x[1]));
  take(rx('hoy'), () => today);
  take(rx('ma[ñn]ana'), () => addDays(today, 1));
  if (repeat && !date) date = today;
  return { text, date, repeat };
}
function takeTime(text) {
  let time = '';
  const set = (m, h, min, part) => {
    h = +h; min = +(min || 0);
    if (part && /^(pm|p\.m|tarde|noche)/i.test(part) && h < 12) h += 12;
    if (part && /^(am|a\.m)/i.test(part) && h === 12) h = 0;
    if (h > 23 || min > 59) return false;
    time = `${pad(h)}:${pad(min)}`; text = text.replace(m[0], ' '); return true;
  };
  let m;
  if ((m = text.match(rx('(?:a las? )?(\\d{1,2})(?:[:.](\\d{2}))? ?(?:hs? )?(?:de|a|por) la (ma[ñn]ana|tarde|noche)'))) && set(m, m[1], m[2], m[3])) return { text, time };
  if ((m = text.match(rx('(?:a las? )?(\\d{1,2})(?:[:.](\\d{2}))? ?(am|pm)'))) && set(m, m[1], m[2], m[3])) return { text, time };
  if ((m = text.match(rx('(?:a las? )?(\\d{1,2})(?:[:.](\\d{2}))? ?(?:hs|h|horas)'))) && set(m, m[1], m[2])) return { text, time };
  if ((m = text.match(rx('(?:a las?|alle|ore) (\\d{1,2})(?:[:.](\\d{2}))?'))) && set(m, m[1], m[2])) return { text, time };
  if ((m = text.match(rx('(\\d{1,2}):(\\d{2})'))) && set(m, m[1], m[2])) return { text, time };
  if ((m = text.match(rx('(?:a|por|de) la (ma[ñn]ana|tarde|noche)')))) {
    time = /^ma/i.test(m[1]) ? '09:00' : /^t/i.test(m[1]) ? '16:00' : '21:00'; text = text.replace(m[0], ' ');
  }
  return { text, time };
}
const tidy = s => cap(s.replace(/\s+/g, ' ').replace(/^[\s,.;:-]+|[\s,;:-]+$/g, '').replace(/\s(el|a|para el|para)$/i, '').trim());

/* separa el lugar cuando hay una dirección: "turno en Medicina X Via Roma 41, 00100 Ciudad" */
const STREET = `(?:(?:via|viale|piazza|piazzale|vicolo|calle|avenida|avda\\.?|av\\.?|plaza)\\s+(?!zoom|mail|e-?mail|whats|teams|meet|skype|tel|video)|(?:corso|largo|paseo|strada)\\s+(?!de |di |con |por |en ))[\\p{L}\\d]`;
export function takePlace(text) {
  const after = text.match(new RegExp(`^(.*\\S)\\s+(?:en|in|presso)\\s+((?:(?!\\s(?:en|in|presso)\\s).)*?(?:${L}${STREET}|${L}\\d{5}\\s+\\p{L}).*)$`, 'isu'));
  const m = after || text.match(new RegExp(`^(.*\\S)\\s+(${STREET}[^\\d]{0,50}\\d.*)$`, 'isu'));
  return m && /\p{L}/u.test(m[1]) ? { text: m[1], place: tidy(m[2]) } : { text, place: '' };
}

/* Convierte una frase en tarea, gasto, ingreso, compra o nota. Devuelve null si no hay nada. */
export function parseCapture(raw, today) {
  const text = String(raw || '').trim();
  if (!text) return null;
  let m;
  if ((m = text.match(/^(?:alertas?|avisos?|recordatorio|recordar)\s*:?\s+(.+)$/isu))) {
    const secret = rx('privad[oa]|solo para m[ií]'), t = takeTime(m[1]), d = takeDate(t.text, today), body = tidy(d.text.replace(secret, ' ').replace(/!+/g, ' '));
    return body ? { type: 'alert', text: body, date: d.date || today, time: t.time, repeat: d.repeat, priv: secret.test(d.text) } : null;
  }
  if ((m = text.match(/^(?:nota|idea)\s*[:\s]\s*(.+)$/isu))) return { type: 'note', text: m[1].trim() };

  m = text.match(/^(gast[eé]|pagu[eé]|cobr[eé]|ingres[oó]|me pagaron)\s+(.*)$/isu);
  if (m) {
    const pay = m[2].match(PAY_RX), acct = pay ? payName(pay[1]) : ''; if (pay) m[2] = m[2].replace(pay[0], ' ');
    const amt = m[2].match(/[€$]?\s?(\d[\d.,]*)\s?(?:€|\$|euros?|pesos?)?/iu);
    const amount = amt ? parseAmount(amt[1].replace(/[.,]+$/, '')) : 0;
    if (amount > 0) {
      const type = /^(gast|pagu)/i.test(m[1]) ? 'expense' : 'income';
      const note = tidy(m[2].replace(amt[0], ' ').replace(/^\s*(en|de|por|para)(\s+(el|la|los|las))?\s+/iu, ' '));
      return { type, amount, note, cat: type === 'expense' ? guessCat(note) : guessIn(note), acct };
    }
  }

  // la hora va antes que "mañana", para que "a la mañana" no se lea como el día siguiente
  const t = takeTime(text), d = takeDate(t.text, today);
  m = text.match(/^(?:comprar|compras?\s*:)\s*(.+)$/isu);
  if (m && !d.date && !t.time) {
    const items = m[1].split(/,|\s+y\s+|\n/iu).map(tidy).filter(Boolean);
    if (items.length) return { type: 'shopping', items };
  }
  const secret = rx('privad[oa]|solo para m[ií]');
  const priv = secret.test(d.text); d.text = d.text.replace(secret, ' ');
  const star = /!/.test(d.text) || rx('importante|urgente').test(d.text);
  const spot = takePlace(d.text.replace(/!+/g, ' ').replace(rx('importante|urgente'), ' ').replace(/\s+/g, ' ').trim()), title = tidy(spot.text);
  if (!title) return null;
  return { type: 'task', title, place: spot.place, date: d.date || (t.time ? today : ''), time: t.time, repeat: d.repeat, star, priv };
}

/* Un horario leído de un adjunto: "lunes 19hs entrenamiento" cae en la semana de ese adjunto. Null si falta el día. */
export function parseInWeek(text, monday) {
  const p = parseCapture(text, addDays(monday, -1));
  return p && p.type === 'task' && p.date >= monday && p.date <= addDays(monday, 6) && new RegExp(L + '(?:lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo|\\d{1,2}/\\d{1,2}|\\d{1,2} (?:de )?(?:' + MONTH_RX + '))' + R, 'iu').test(text) ? p : null;
}

/* ¿la alerta suena ese día? */
export function alertOn(a, day) {
  if (!a.date || day < a.date) return false;
  if (a.repeat === 'daily') return true;
  if (a.repeat === 'weekly') return parseD(day).getDay() === parseD(a.date).getDay();
  if (a.repeat === 'monthly') return addMonths(day.slice(0, 7) + '-01', 0, parseD(a.date).getDate()) === day;
  return day === a.date;
}

/* ---------- hábitos ---------- */
/* Racha: días programados seguidos cumplidos. Si hoy todavía no está hecho, no la corta. */
export function streak(days, isDone, today) {
  if (!days.length) return 0;
  let n = 0, d = today;
  if (!isDone(d)) d = addDays(d, -1);
  for (let i = 0; i < 3660; i++, d = addDays(d, -1)) {
    if (isDone(d)) n++;
    else if (days.includes(parseD(d).getDay())) break;
  }
  return n;
}

/* ---------- casa ---------- */
/* días elegidos (0 = domingo); las rutinas anteriores solo tenían "todos los días" o "un día por semana" */
export const choreDays = c => c.days?.length ? c.days : c.freq === 'weekly' ? [c.day] : [0, 1, 2, 3, 4, 5, 6];
export const choreOn = (c, d) => choreDays(c).includes(parseD(d).getDay());
/* la vez que corresponde en la semana de lunes a domingo: la última que ya tocó o, si todavía no tocó, la primera que viene */
export function choreTurn(c, d) {
  const week = [...Array(7)].map((_, i) => addDays(mondayOf(d), i)).filter(x => choreOn(c, x));
  return week.filter(x => x <= d).pop() || week[0];
}
/* con un solo día se marca una vez por semana; con varios, cada vez por separado */
export const chorePeriod = (c, d) => choreDays(c).length === 1 ? mondayOf(d) : choreTurn(c, d);
/* ¿Toca hoy? Aparece desde su día hasta que se hace, vuelve a tocar o termina la semana. */
export const choreDue = (c, d) => choreTurn(c, d) <= d;
export const daysText = days => days.length === 7 ? 'Todos los días' : cap([1, 2, 3, 4, 5, 6, 0].filter(d => days.includes(d)).map(d => days.length === 1 ? DOW[d] : DOW[d].slice(0, 3)).join(', '));

/* ---------- por dónde empezar ---------- */
export function suggest(tasks, today, skip = []) {
  const score = t => (t.star ? 40 : 0) + (t.date && t.date < today ? 30 + Math.min(10, daysBetween(t.date, today)) : 0) + (t.date === today ? 20 : 0) + (t.time ? 5 : 0) - (t.date > today ? daysBetween(today, t.date) : 0);
  return tasks.filter(t => !t.done && !skip.includes(t.id)).sort((a, b) => score(b) - score(a))[0] || null;
}

/* ---------- datos ---------- */
export const COLLECTIONS = ['tasks', 'habits', 'goals', 'moves', 'notes', 'shop', 'dates', 'chores', 'files', 'pantry', 'dishes', 'alerts', 'gymdays', 'gymex', 'gymcur', 'gymlog'];
export function normalize(d) {
  const out = d && typeof d === 'object' ? { ...d } : {};
  out.v = out.v || 1;
  COLLECTIONS.forEach(c => { out[c] = Array.isArray(out[c]) ? out[c] : []; });
  out.marks = out.marks && typeof out.marks === 'object' ? out.marks : {};
  return out;
}
/* Combina dos copias: de cada cosa gana la versión más nueva. Los borrados viajan como marca durante 180 días. */
export function merge(a, b, now = Date.now()) {
  a = normalize(a); b = normalize(b);
  const out = { ...b, rec: b.rec || a.rec, marks: { ...b.marks } }, cutoff = now - 180 * 864e5;
  for (const c of COLLECTIONS) {
    const map = new Map(b[c].map(x => [x.id, x]));
    a[c].forEach(x => { const y = map.get(x.id); if (!y || (x.updated || 0) > (y.updated || 0)) map.set(x.id, x); });
    out[c] = [...map.values()].filter(x => !(x.deleted && (x.updated || 0) < cutoff));
  }
  for (const [k, v] of Object.entries(a.marks)) if (!out.marks[k] || v.t > out.marks[k].t) out.marks[k] = v;
  return out;
}

/* ---------- comidas ---------- */
const stem = w => w.length > 3 ? w.replace(/s$/, '').replace(/e$/, '') : w;
const FILLER = new Set(['de', 'del', 'la', 'el', 'los', 'las', 'con', 'en', 'para', 'un', 'una', 'y', 'al', 'gr', 'g', 'kg', 'ml', 'l']);
const words = s => norm(s).split(/[^a-z]+/).filter(w => w && !FILLER.has(w)).map(stem);
/* ¿es lo mismo? "tomates cherry" sirve para "tomate"; "salsa de tomate" no, porque lo principal es la salsa */
export function sameFood(have, need) {
  const a = words(have), b = words(need);
  return !!a.length && !!b.length && a[0] === b[0] && (b.every(w => a.includes(w)) || a.every(w => b.includes(w)));
}
export const splitItems = s => String(s || '').split(/[,\n;]+/).map(x => cap(x.replace(/\s+/g, ' ').trim())).filter(Boolean);
/* platos ordenados por lo que falta; los que no usan nada de lo que hay van al final */
export function dishIdeas(dishes, pantry) {
  return dishes.map(d => {
    const have = d.ing.filter(i => pantry.some(p => sameFood(p.text, i)));
    return { dish: d, have, missing: d.ing.filter(i => !have.includes(i)) };
  }).sort((a, b) => !a.have.length - !b.have.length || a.missing.length - b.missing.length || b.have.length - a.have.length);
}
const COLD = 'leche queso yogur manteca huevo carne pollo pescado jamon salchicha crema verdura lechuga tomate zanahoria rucula espinaca brocoli zapallito hamburguesa milanesa salmon mozzarella ricota fiambre pepino apio frutilla'.split(' ');
export const isCold = s => words(s).some(w => COLD.some(c => stem(c) === w));

/* ---------- código de recuperación ---------- */
const ABC = 'ABCDEFGHJKMNPQRSTVWXYZ0123456789'; // 32 signos, sin I, L, O ni U para no confundirlos
export const makeCode = bytes => [...bytes].map(b => ABC[b % 32]).join('').replace(/.{4}(?=.)/g, '$&-');
export const cleanCode = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');

/* ---------- compartido y privado ---------- */
/* Lo que ven los dos va en "casa"; lo demás, en la parte privada de cada persona. */
const SHARED = ['shop', 'chores', 'files', 'pantry', 'dishes'], MIXED = ['tasks', 'dates', 'moves', 'alerts']; // las mixtas son compartidas salvo que tengan priv
const sharedMark = k => /^(m|c|p|b|k)\||^s\|cur$/.test(k); // comidas, limpiezas, nombres, presupuesto, comercios y moneda
/* Devuelve la parte pedida siempre en el mismo orden, para poder comparar dos copias como texto. */
export function part(data, which) {
  const casa = which === 'casa', out = { v: 1 };
  if (!casa) { out.me = data.me; out.casaKey = data.casaKey; out.rec = data.rec; }
  for (const c of COLLECTIONS) {
    out[c] = (data[c] || []).filter(x => (MIXED.includes(c) ? !x.priv : SHARED.includes(c)) === casa).sort((a, b) => a.id < b.id ? -1 : 1);
  }
  out.marks = Object.fromEntries(Object.entries(data.marks || {}).filter(([k]) => sharedMark(k) === casa).sort(([a], [b]) => a < b ? -1 : 1));
  return out;
}
export function join(priv, casa) {
  const out = { v: 1, me: priv.me, casaKey: priv.casaKey, rec: priv.rec };
  priv = normalize(priv); casa = normalize(casa);
  // si algo quedó en las dos partes (por ejemplo, porque pasó de privado a compartido), gana lo más nuevo
  for (const c of COLLECTIONS) {
    const map = new Map();
    for (const x of [...priv[c], ...casa[c]]) { const y = map.get(x.id); if (!y || (x.updated || 0) >= (y.updated || 0)) map.set(x.id, x); }
    out[c] = [...map.values()];
  }
  out.marks = { ...priv.marks };
  for (const [k, v] of Object.entries(casa.marks)) if (!out.marks[k] || v.t >= out.marks[k].t) out.marks[k] = v;
  return out;
}
