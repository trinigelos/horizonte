import test from 'node:test';
import assert from 'node:assert/strict';
import { guessCat } from '../js/lib.js';
import { findAccount, readDate, readAmount, readCsv, fromTable, fromPdf } from '../js/bank.js';

const short = r => r.moves.map(m => [m.date, m.kind, m.amount, m.note, m.cat, m.own]);
const row = (y, ...cells) => cells.map(([x, s]) => ({ s, x, w: s.length * 5, y, p: 1 }));

test('fechas e importes de extractos', () => {
  for (const d of ['2026-07-01', '01/07/2026', '01.07.26', '1 lug 2026', '1 luglio 2026', 'Jul 1, 2026', 46204]) assert.equal(readDate(d), '2026-07-01', String(d));
  assert.equal(readDate('31/02/2026'), null); assert.equal(readDate('1.234,50'), null);
  for (const [s, n] of [['-1.234,56', -1234.56], ['1,234.56', 1234.56], ['−12,50€', -12.5], ['€3.00', 3], ['8,5', 8.5], ['12,00-', -12], ['1.000', 1000]]) assert.equal(readAmount(s), n, s);
});
test('CSV de Revolut: comisión, rechazados y recargas propias', () => {
  const r = fromTable(readCsv('Type,Product,Started Date,Completed Date,Description,Amount,Fee,Currency,State,Balance\nCARD_PAYMENT,Current,2026-07-01 10:00:00,2026-07-02 10:00:00,"Esselunga, RE",-12.50,0.50,EUR,COMPLETED,87.00\nTOPUP,Current,2026-07-03 10:00:00,2026-07-03 10:00:00,Top-up by *1234,100.00,0.00,EUR,COMPLETED,187.00\nCARD_PAYMENT,Current,2026-07-04 10:00:00,,Glovo,-20.00,0.00,EUR,REVERTED,187.00\n'), 'revolut.csv');
  assert.deepEqual(short(r), [['2026-07-02', 'out', 13, 'Esselunga, RE', 'super', false], ['2026-07-03', 'in', 100, 'Top-up by *1234', 'i-otros', true]]); assert.equal(r.acct, 'Revolut');
});
test('tabla con entradas y salidas separadas', () => {
  const r = fromTable([{ name: 'Movimenti', rows: [['Conto Fineco'], ['Data', 'Entrate', 'Uscite', 'Descrizione', 'Descrizione_Completa'], ['01/07/2026', '', -30.2, 'Visa Debit', 'FARMACIA CENTRALE'], ['02/07/2026', 500, '', 'Bonifico', 'Stipendio']] }], 'x.xlsx');
  assert.deepEqual(short(r), [['2026-07-01', 'out', 30.2, 'FARMACIA CENTRALE', 'salud', false], ['2026-07-02', 'in', 500, 'Stipendio', 'i-sueldo', false]]); assert.equal(r.acct, 'Fineco');
});
test('planilla propia: gastos en positivo, secciones, y los excluidos no entran', () => {
  const r = fromTable([{ name: 'Gastos', rows: [['Fecha', 'Mes', 'Cuenta', 'Descripción', 'Sección', 'Importe (€)'], ['01/07/2026', 'Julio', 'N26', 'Algo raro', 'Deporte y ocio', 9], ['', '', '', '', 'Total', 9]] }, { name: 'Excluidos', rows: [['Fecha', 'Descripción', 'Importe'], ['01/07/2026', 'x', 5]] }], 'f.xlsx');
  assert.deepEqual(short(r), [['2026-07-01', 'out', 9, 'Algo raro', 'ocio', false]]); assert.equal(r.moves[0].acct, 'N26');
});
test('ingresos de una planilla propia, por tipo', () => {
  const r = fromTable([{ name: 'Ingresos', rows: [['Fecha', 'Cuenta', 'Descripción', 'Tipo', 'Importe'], ['01/07/2026', 'Fineco', 'Club', 'Sueldo Club', 900], ['02/07/2026', 'PayPal', 'Ana (medialunas)', 'Transferencias de personas / ventas', 9], ['03/07/2026', 'PayPal', 'Ana', 'Transferencias de personas / ventas', 5], ['04/07/2026', 'N26', 'Dueño', 'Devolución depósito', 50]] }], 'f.xlsx');
  assert.deepEqual(r.moves.map(m => [m.cat, m.acct, m.sure]), [['i-sueldo', 'Fineco', true], ['i-ventas', 'PayPal', true], ['i-personas', 'PayPal', true], ['i-reint', 'N26', true]]);
});
test('PDF con columnas de salida, entrada y saldo', () => {
  const r = fromPdf([...row(10, [20, 'Data'], [100, 'Descrizione'], [300, 'Denaro in uscita'], [400, 'Denaro in entrata'], [510, 'Saldo']),
    ...row(30, [20, '1 lug 2026'], [100, 'Glovo'], [300, '€25.40'], [510, '€74.60']), ...row(40, [100, 'A: Glovo, Milano']),
    ...row(60, [20, '2 lug 2026'], [100, 'Maria Rossi'], [400, '€1,200.00'], [510, '€1,274.60'])], 'revolut.pdf');
  assert.deepEqual(short(r), [['2026-07-01', 'out', 25.4, 'Glovo', 'salidas', false], ['2026-07-02', 'in', 1200, 'Maria Rossi', 'i-otros', false]]); assert.equal(r.unsure, false);
});
test('PDF con importes con signo y descripción en varias líneas', () => {
  const r = fromPdf([...row(10, [20, 'Lidl Italia'], [300, '01.07.2026'], [450, '-41,66€']), ...row(20, [20, 'Data valuta 01.07.2026']),
    ...row(40, [20, '03/07/26'], [70, '04/07/26'], [130, 'PAGAMENTO VISA DEBIT'], [450, '-7,00']), ...row(50, [130, 'TRENITALIA ROMA']),
    ...row(70, [20, 'Rossi'], [300, '05.07.2026'], [450, '+10,00€']), ...row(90, [20, 'Saldo al'], [300, '31.07.2026'], [450, '99,00€'])], 'n26.pdf');
  assert.deepEqual(short(r), [['2026-07-01', 'out', 41.66, 'Lidl Italia', 'super', false], ['2026-07-03', 'out', 7, 'PAGAMENTO VISA DEBIT TRENITALIA ROMA', 'transporte', false], ['2026-07-05', 'in', 10, 'Rossi', 'i-otros', false]]);
});
test('viajes, transporte y lujos', () => {
  const r = fromTable([{ name: 'Gastos', rows: [['Fecha', 'Cuenta', 'Descripción', 'Sección', 'Importe'], ['01/07/2026', 'N26', 'Ryanair', 'Transporte y viajes', 60], ['02/07/2026', 'N26', 'Trenitalia', 'Transporte y viajes', 9], ['03/07/2026', 'N26', 'Algo', 'Lujos', 30], ['04/07/2026', 'N26', 'Hotel Sol', 'Viajes', 80]] }], 'f.xlsx');
  assert.deepEqual(r.moves.map(m => m.cat), ['viajes', 'transporte', 'lujos', 'viajes']);
  assert.equal(guessCat('cena lujo'), 'lujos'); assert.equal(guessCat('Booking.com'), 'viajes'); assert.equal(guessCat('peaje auto'), 'transporte');
});
test('reconoce el banco aunque nombre a otros', () => {
  assert.equal(findAccount('Type,Product,Started Date,Completed Date,Description x', 'account.csv'), 'Revolut');
  assert.equal(findAccount('Booking Date Value Date Partner Name Partner Iban Type 2026 Revolut Revolut', 'export.csv'), 'N26');
  assert.equal(findAccount('Data Entrate Uscite Descrizione Descrizione_Completa Bonifico verso N26 Revolut', 'movimenti.xlsx'), 'Fineco');
  assert.equal(findAccount('Estratto conto Revolut Bank UAB ... trasferimento a N26 N26 N26', 'doc.pdf'), 'Revolut');
  assert.equal(findAccount('Lista', 'x.pdf', [{ detail: 'BAR IT Carta N. ***** 000 Data operazione 01/01/26' }]), 'Fineco');
  assert.equal(findAccount('Revolut N26 mezclados', 'x.pdf'), ''); assert.equal(findAccount('nada', 'estratto_n26.pdf'), 'N26');
});
