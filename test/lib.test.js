import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCapture, parseAmount, streak, merge, addMonths, occurrence, suggest, nextDate, mondayOf, choreDue, choreOn, choreDays, daysText, chorePeriod, part, join, makeCode, cleanCode, parseInWeek, sameFood, dishIdeas, splitItems, isCold, alertOn, looksOwn, isNamed, cleanNote, guessIn, party, transferText, finecoStyle, guessCat, staleOwn, splitNames, otherEnd } from '../js/lib.js';

const T = '2026-12-27'; // domingo
const p = s => parseCapture(s, T);
const task = (s, o) => { const r = p(s); for (const k in o) assert.equal(r[k], o[k], `${s} → ${k}`); };

test('captura: tareas con fecha y hora', () => {
  task('mañana 15hs dentista', { type: 'task', title: 'Dentista', date: '2026-12-28', time: '15:00' });
  task('Dentista el martes a las 9:30', { title: 'Dentista', date: '2026-12-29', time: '09:30' });
  task('mañana a la mañana llamar a Ana', { title: 'Llamar a Ana', date: '2026-12-28', time: '09:00' });
  task('cena a las 9 de la noche', { title: 'Cena', date: T, time: '21:00' });
  task('pasado mañana entregar informe!', { title: 'Entregar informe', date: '2026-12-29', star: true });
  task('trámite 15/3', { title: 'Trámite', date: '2027-03-15' });
  task('turno 5 de enero', { title: 'Turno', date: '2027-01-05' });
  task('regar las plantas cada lunes', { title: 'Regar las plantas', date: '2026-12-28', repeat: 'weekly' });
  task('vitaminas todos los días', { title: 'Vitaminas', date: T, repeat: 'daily' });
  task('ordenar el placard', { title: 'Ordenar el placard', date: '', time: '' });
  task('reunión 12:30', { title: 'Reunión', time: '12:30', date: T });
  task('comprar pasajes el sábado', { type: 'task', title: 'Comprar pasajes', date: '2027-01-02' });
  task('algo 31/2', { date: '' });
});
test('captura: turnos con fecha, hora y dirección', () => {
  const r = { type: 'task', title: 'Turno medico', date: '2027-01-20', time: '10:30', place: 'Medicina di Prueba Via Ejemplo Largo 41, 00100 Roma' };
  task('Turno medico, 20 enero 10:30 en Medicina di Prueba Via Ejemplo Largo 41, 00100 Roma', r);
  task('Turno medico, 20 enero en Medicina di Prueba Via Ejemplo Largo 41, 00100 Roma a las 10:30', r);
  task('turno medico martes 20 de enero de 2027 alle 10.30 en Medicina di Prueba Via Ejemplo Largo 41, 00100 Roma', r);
  task('dentista 5 feb 9hs Via 25 Aprile 3', { title: 'Dentista', date: '2027-02-05', time: '09:00', place: 'Via 25 Aprile 3' });
  task('visita 3 gennaio ore 15 in Piazza Prueba', { title: 'Visita', date: '2027-01-03', time: '15:00', place: 'Piazza Prueba' });
  task('turno el 8 a las 11', { title: 'Turno', date: '2027-01-08', time: '11:00', place: '' });
  task('turno día 30 11hs', { title: 'Turno', date: '2026-12-30' });
  task('cena en lo de Ana mañana 21hs', { title: 'Cena en lo de Ana', date: '2026-12-28', place: '' });
  task('llamada via zoom mañana 10hs', { title: 'Llamada via zoom', place: '' });
  task('corso de italiano nivel 2 mañana 18hs', { title: 'Corso de italiano nivel 2', place: '' });
  task('comprar 2 martillos', { title: undefined }); task('jugar 3 marcianitos', { title: 'Jugar 3 marcianitos', date: '' });
});
test('captura: plata, compras y notas', () => {
  task('gasté 12,50 en el super', { type: 'expense', amount: 12.5, cat: 'super', note: 'Super' });
  task('pagué €30 de luz', { type: 'expense', amount: 30, cat: 'casa', note: 'Luz' });
  task('cobré 1.200 sueldo', { type: 'income', amount: 1200, note: 'Sueldo', cat: 'i-sueldo', acct: '' });
  task('cobré 30 de medialunas en efectivo', { type: 'income', amount: 30, note: 'Medialunas', cat: 'i-ventas', acct: 'Efectivo' });
  task('gasté 12 con revolut en el súper', { type: 'expense', amount: 12, note: 'Súper', cat: 'super', acct: 'Revolut' });
  task('gasté 12 en el súper por N26.', { type: 'expense', amount: 12, cat: 'super', acct: 'N26' });
  assert.deepEqual(p('comprar leche, pan y huevos').items, ['Leche', 'Pan', 'Huevos']);
  task('nota: el wifi es rojo', { type: 'note', text: 'el wifi es rojo' });
  assert.equal(p('   '), null);
});
test('importes', () => {
  assert.equal(parseAmount('1.250,50'), 1250.5); assert.equal(parseAmount('1,250.50'), 1250.5);
  assert.equal(parseAmount('1250.5'), 1250.5); assert.equal(parseAmount('1.250'), 1250); assert.equal(parseAmount('7'), 7);
});
test('racha: hoy pendiente no corta, los días libres tampoco', () => {
  const done = new Set(['2026-12-25', '2026-12-24', '2026-12-23']);
  assert.equal(streak([1, 2, 3, 4, 5], d => done.has(d), T), 3);
  assert.equal(streak([0, 1, 2, 3, 4, 5, 6], d => done.has(d), T), 0);
  assert.equal(streak([0, 1, 2, 3, 4, 5, 6], d => d === T, T), 1);
});
test('combinar dos dispositivos', () => {
  const now = Date.now();
  const a = { tasks: [{ id: '1', title: 'nuevo', updated: now }, { id: '3', updated: now }], marks: { x: { v: 1, t: 5 } } };
  const b = { tasks: [{ id: '1', title: 'viejo', updated: now - 9 }, { id: '2', deleted: true, updated: now }, { id: '4', deleted: true, updated: 1 }], marks: { x: { v: 2, t: 9 } } };
  const m = merge(a, b, now);
  assert.deepEqual(m.tasks.map(t => t.id).sort(), ['1', '2', '3']);
  assert.equal(m.tasks.find(t => t.id === '1').title, 'nuevo');
  assert.equal(m.marks.x.v, 2);
});
test('fechas', () => {
  assert.equal(addMonths('2027-01-31', 1), '2027-02-28');
  assert.equal(nextDate({ repeat: 'monthly', date: '2027-02-28', day: 31 }), '2027-03-31');
  assert.equal(occurrence({ yearly: true, date: '1990-01-10' }, T), '2027-01-10');
  assert.equal(occurrence({ yearly: true, date: '1992-02-29' }, T), '2027-02-28');
  assert.equal(mondayOf(T), '2026-12-21');
});
test('lo privado nunca entra en la parte compartida', () => {
  const d = { pantry: [], me: 'yo', casaKey: 'k', tasks: [{ id: 'b' }, { id: 'a', priv: true }], dates: [], shop: [{ id: 's' }], chores: [], habits: [{ id: 'h' }], goals: [], moves: [{ id: 'm', priv: true }, { id: 'mm' }], notes: [{ id: 'n' }],
    marks: { 'jt|2026-12-27': { v: 'x', t: 1 }, 'b|super': { v: 1, t: 1 }, 's|cur': { v: '€', t: 1 }, 's|name': { v: 'x', t: 1 }, 'h|h|1': { v: 1, t: 1 }, 'c|1|2': { v: 1, t: 1 }, 'm|1|a': { v: 1, t: 1 } } };
  const casa = part(d, 'casa');
  assert.deepEqual(casa.tasks.map(t => t.id), ['b']); assert.equal(casa.shop.length, 1); assert.deepEqual(casa.moves.map(t => t.id), ['mm']);
  for (const c of ['habits', 'goals', 'notes']) assert.equal(casa[c].length, 0);
  assert.deepEqual(Object.keys(casa.marks), ['b|super', 'c|1|2', 'm|1|a', 's|cur']); assert.equal(casa.casaKey, undefined);
  const j = join(part(d, 'priv'), casa);
  assert.equal(JSON.stringify(part(j, 'casa')), JSON.stringify(casa)); assert.equal(JSON.stringify(part(j, 'priv')), JSON.stringify(part(d, 'priv')));
  assert.equal(p('mañana regalo sorpresa privado').priv, true); assert.equal(p('mañana regalo sorpresa privado').title, 'Regalo sorpresa');
});
test('código de recuperación', () => {
  const code = makeCode(Uint8Array.from({ length: 24 }, (_, i) => i * 11));
  assert.match(code, /^([A-Z0-9]{4}-){5}[A-Z0-9]{4}$/);
  assert.equal(cleanCode(' ' + code.toLowerCase().replace(/-/g, ' ')), cleanCode(code));
  assert.equal(merge({ rec: 'a' }, {}).rec, 'a'); assert.equal(merge({ rec: 'a' }, { rec: 'b' }).rec, 'b');
  assert.equal(part({ rec: 'a' }, 'casa').rec, undefined); assert.equal(join(part({ rec: 'a' }, 'priv'), {}).rec, 'a');
});
test('horarios de un adjunto caen en su semana', () => {
  const M = '2027-01-04', d = s => parseInWeek(s, M)?.date;
  assert.equal(d('lunes 19hs entrenamiento'), '2027-01-04'); assert.equal(d('sábado 15:30 partido'), '2027-01-09'); assert.equal(d('domingo descanso'), '2027-01-10');
  assert.equal(d('6/1 gimnasio'), '2027-01-06'); assert.equal(d('20/1 gimnasio'), undefined); assert.equal(d('entrenamiento 19hs'), undefined); assert.equal(d('hoy partido'), undefined);
});
test('pasar de privado a compartido no duplica: gana lo más nuevo', () => {
  const j = join({ moves: [{ id: '1', note: 'viejo', updated: 1 }], marks: { 'b|super': { v: 1, t: 1 } } }, { moves: [{ id: '1', note: 'nuevo', updated: 2 }], marks: { 'b|super': { v: 2, t: 2 } } });
  assert.deepEqual(j.moves.map(m => m.note), ['nuevo']); assert.equal(j.marks['b|super'].v, 2);
});
test('qué cocinar con lo que hay', () => {
  assert.ok(sameFood('Tomates cherry', 'tomate')); assert.ok(sameFood('huevos', 'Huevo')); assert.ok(!sameFood('salsa de tomate', 'tomate')); assert.ok(!sameFood('pan', 'panceta'));
  const ideas = dishIdeas([{ name: 'Tarta', ing: ['Acelga', 'Tapa de tarta'] }, { name: 'Tortilla', ing: ['Huevos', 'Papas'] }, { name: 'Pasta', ing: ['Fideos', 'Tomate', 'Queso'] }], ['huevo', 'papa', 'fideos'].map(text => ({ text })));
  assert.deepEqual(ideas.map(i => [i.dish.name, i.missing.length]), [['Tortilla', 0], ['Pasta', 2], ['Tarta', 2]]);
  assert.deepEqual(splitItems('leche, pan;  huevos\n'), ['Leche', 'Pan', 'Huevos']); assert.ok(isCold('Queso rallado')); assert.ok(!isCold('Arroz'));
});
test('traspasos entre cuentas y entre ustedes', () => {
  for (const s of ['Bonifico verso N26', 'Top-up by *1234', 'Revolut**5678*', 'Giroconto', 'Trasferimento a PayPal', 'Trasferimento sul conto bancario', 'Transferencia a Revolut']) assert.ok(looksOwn(s), s);
  for (const s of ['PayPal *Shein', 'Pagamento PayPal Netflix', 'Addebito SEPA PayPal Europe', 'Revolut Premium plan fee', 'Comisión PayPal', 'Esselunga', 'Bonifico da Laura Bianchi', 'Bonifico Laura Bianchi Revolut Bank', 'Bonifico da Laura per N26']) assert.ok(!looksOwn(s), s);
  const names = ['Ana Pérez', 'Juan Gómez'];
  assert.ok(isNamed('BONIFICO DA GOMEZ JUAN MARIA', names)); assert.ok(isNamed('To Ana Perez', names)); assert.ok(!isNamed('Juan Rossi', names)); assert.ok(!isNamed('Analia Perez', names)); assert.ok(isNamed('Anabela Ruiz', ['Anab'])); assert.ok(!isNamed('algo', []));
  assert.deepEqual(splitNames('Ana Pérez y Juan Gómez'), names); assert.deepEqual(splitNames('Ana Pérez, Juan Gómez'), names);
  for (const ns of [names, ['Ana'.padEnd(4, 'x'), 'Juan']]) assert.ok(isNamed('GOMEZ JUAN E PEREZ ANA', ns)); // cuenta a nombre de los dos
  const a = { id: 1, kind: 'out', amount: 100, acct: 'Fineco', date: T, own: true }, z = { id: 2, kind: 'in', amount: 100, acct: 'N26', date: '2026-12-28' };
  assert.equal(otherEnd(a, [a, z]), z); assert.equal(otherEnd(a, [a, z, { ...z, id: 3 }]), null); assert.equal(otherEnd(a, [a, { ...z, acct: 'Fineco' }]), null); assert.equal(otherEnd(a, [a, z, { ...z, id: 4, own: true }]), null); assert.equal(otherEnd(a, [a, { ...z, date: '2027-01-05' }]), null);
});
test('nombres del banco sin relleno', () => {
  const card = 'Carta N. ***** 000 Data operazione 01/01/26';
  for (const [s, n, c] of [['Ben: Mario Rossi Ins: 01/01/2026 00:01 :00 Da: PHONE Iban: IT00X TransID: 1', 'Mario Rossi', 'otros'], ['Beneficiario: bar prueba caffe IBAN: I T00 Data Inserime nto: 01/01/2026 08:00:00 Canale: PHONE', 'bar prueba caffe', 'salidas'],
    ['TIENDA EJEMPLO ROMA IT ' + card, 'TIENDA EJEMPLO ROMA', 'otros'], ['FARMACIA EJEMPLO - IT ' + card, 'FARMACIA EJEMPLO', 'salud'], ['To Laura Bianchi', 'Laura Bianchi', 'otros'], ['Esselunga', 'Esselunga', 'super'], ['Toro Loco', 'Toro Loco', 'otros']]) { assert.equal(cleanNote(s), n); assert.equal(guessCat(cleanNote(s)), c, n); }
  assert.ok(finecoStyle('X IT ' + card)); assert.ok(!finecoStyle('Lidl')); assert.equal(cleanNote(''), '');
});
test('quién manda y quién recibe', () => {
  const me = ['Ana Pérez', 'Juan Gómez'], own = (s, k) => isNamed(transferText(s, k), me) || looksOwn(transferText(s, k));
  const a = 'Ordinante: Rosa Maria Prueba Benefi ciario: Ana Perez Banca Ordinante: Revolut Bank UAB Italy Br Data accredit', b = 'Ord: Pedro Ejemplo Ben: ANA PEREZ Dt-ord: 01/01/2026 Banca Ord: BAN KING X S.A Info-Cli: Payout - Envi', c = 'Ordinante: EJEMPLO ROSA Benef iciario: Ana Perez Banca Ordinante: BANCA X SP Data accredi';
  assert.equal(party(a, 'in'), 'Rosa Maria Prueba'); assert.equal(party(b, 'in'), 'Pedro Ejemplo'); assert.equal(party(c, 'in'), 'EJEMPLO ROSA');
  for (const s of [a, b, c]) { assert.ok(!own(s, 'in'), s); assert.equal(guessIn(s), 'i-personas'); }
  assert.ok(own('Ordinante: GOMEZ JUAN E PEREZ ANA Beneficiario: Ana Perez Banca Ordinante: X', 'in')); assert.ok(own('Ord: Juan Gomez Ben: Ana Perez', 'in')); assert.ok(own('Ben: Ana Perez Ins: 01/01/2026', 'out'));
  assert.ok(finecoStyle(a) && finecoStyle(b));
  assert.equal(party('Ord: Ana Perez Ben: Rosa Prueba Ins: 1', 'out'), 'Rosa Prueba'); assert.ok(!own('Ord: Ana Perez Ben: Rosa Prueba', 'out')); assert.equal(party('Esselunga'), ''); assert.equal(party('Banca Ordinante: X'), '');
});
test('traspasos mal marcados por versiones anteriores', () => {
  assert.ok(staleOwn('Bonifico Laura Bianchi Revolut Bank')); assert.ok(!staleOwn('Bonifico verso N26')); assert.ok(!staleOwn('Ana Pérez'));
  assert.deepEqual(splitNames('Ana Pérez Juan Gómez'), ['Ana Pérez', 'Juan Gómez']); assert.deepEqual(splitNames('Ana Pérez, Juan Gómez'), ['Ana Pérez', 'Juan Gómez']); assert.deepEqual(splitNames('Ana Pérez'), ['Ana Pérez']);
});
test('la versión que se muestra es la publicada', async () => {
  const { readFileSync } = await import('node:fs'), read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
  assert.equal(read('js/app.js').match(/const VERSION = (\d+)/)[1], read('sw.js').match(/horizonte-(\d+)/)[1]);
});
test('categoría Amelie', () => { assert.equal(guessCat('Compra Amelie super'), 'amelie'); assert.equal(guessIn('Bonifico Amélie'), 'i-amelie'); });
test('alertas del día', () => {
  task('alerta: sacar la basura 21hs', { type: 'alert', text: 'Sacar la basura', date: T, time: '21:00', repeat: '', priv: false });
  task('recordar mañana pagar la luz privado', { type: 'alert', text: 'Pagar la luz', date: '2026-12-28', priv: true });
  task('alerta tomar vitaminas todos los días', { type: 'alert', repeat: 'daily' });
  assert.ok(alertOn({ date: T }, T)); assert.ok(!alertOn({ date: T }, '2026-12-28')); assert.ok(alertOn({ date: T, repeat: 'daily' }, '2027-02-01')); assert.ok(!alertOn({ date: T, repeat: 'daily' }, '2026-12-26'));
  assert.ok(alertOn({ date: T, repeat: 'weekly' }, '2027-01-03')); assert.ok(alertOn({ date: '2027-01-31', repeat: 'monthly' }, '2027-02-28')); assert.ok(!alertOn({ date: '2027-01-31', repeat: 'monthly' }, '2027-03-28'));
});
test('limpiezas de la casa', () => {
  const w = { freq: 'weekly', day: 4 }; // jueves
  assert.equal(choreDue(w, '2026-12-23'), false); assert.equal(choreDue(w, '2026-12-24'), true); assert.equal(choreDue(w, T), true);
  assert.equal(choreDue({ freq: 'weekly', day: 0 }, '2026-12-26'), false);
  assert.equal(chorePeriod(w, T), '2026-12-21'); assert.equal(chorePeriod({ freq: 'daily' }, T), T);
});
test('rutinas con varios días elegidos', () => {
  const c = { days: [1, 3, 5] }; // 21, 23 y 25 de diciembre de 2026
  assert.ok(choreOn(c, '2026-12-23')); assert.ok(!choreOn(c, '2026-12-24')); assert.ok(choreDue(c, '2026-12-24'));
  assert.equal(chorePeriod(c, '2026-12-22'), '2026-12-21'); assert.equal(chorePeriod(c, '2026-12-23'), '2026-12-23'); assert.equal(chorePeriod(c, T), '2026-12-25');
  assert.equal(choreDue({ days: [3, 5] }, '2026-12-22'), false); assert.equal(chorePeriod({ days: [3, 5] }, '2026-12-22'), '2026-12-23');
  assert.deepEqual(choreDays({ freq: 'weekly', day: 4 }), [4]); assert.equal(choreDays({ freq: 'daily' }).length, 7);
  assert.equal(daysText([1, 3, 0]), 'Lun, mié, dom'); assert.equal(daysText([4]), 'Jueves'); assert.equal(daysText([0, 1, 2, 3, 4, 5, 6]), 'Todos los días');
});
test('por dónde empezar', () => {
  const ts = [{ id: 'a', date: T }, { id: 'b', star: true, date: T }, { id: 'c', date: '2026-12-26' }];
  assert.equal(suggest(ts, T).id, 'b'); assert.equal(suggest(ts, T, ['b']).id, 'c');
});
