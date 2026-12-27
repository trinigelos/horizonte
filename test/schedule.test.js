import test from 'node:test';
import assert from 'node:assert/strict';
import { readSchedule } from '../js/schedule.js';

const at = (s, col, y) => ({ s, x: 100 + col * 80 - 15, w: 30, y, p: 1 });
const head = ['LUNEDI', 'MARTEDI', 'MERCOLEDI', 'GIOVEDI', 'VENERDI', 'SABATO', 'DOMENICA'].map((d, i) => at(d, i + 1, 10));
const week = (dates, y) => dates.map((d, i) => at(d, i + 1, y));
const items = [...head,
  ...week(['28-dic', '29-dic', '30-dic', '31-dic', '01-gen', '02-gen', '03-gen'], 20),
  at('SETTIMANA 1', 0, 28), at('7:00-11:00', 0, 36), at('15:00-17:30', 0, 60),
  at('Prehab', 1, 28), at('Palestra', 1, 36), at('Test (a chiamata)', 1, 60),
  at('CENA', 2, 28), at('(20:00-23:00)', 2, 36),
  at('CONTRAPPOSTO', 6, 36), at('VS', 6, 44), at('LEONI', 6, 52),
  ...week(['04-gen', '05-gen', '06-gen', '07-gen', '08-gen', '09-gen', '10-gen'], 80), at('Piscina', 3, 90)];

test('planilla semanal: días, turnos, horario propio, partido y cambio de año', () => {
  const ev = readSchedule(items, '2026-12-27').map(({ notes, ...e }) => e);
  assert.deepEqual(ev, [
    { date: '2026-12-28', time: '07:00', end: '11:00', title: 'Entrenamiento', match: false },
    { date: '2026-12-28', time: '15:00', end: '17:30', title: 'Test (a chiamata)', match: false },
    { date: '2026-12-29', time: '20:00', end: '23:00', title: 'Cena', match: false },
    { date: '2027-01-02', time: '', end: '', title: 'Partido vs Leoni', match: true },
    { date: '2027-01-06', time: '', end: '', title: 'Piscina', match: false }
  ]);
});
test('un PDF que no es una planilla no inventa nada', () => assert.deepEqual(readSchedule([at('Hola', 0, 1), at('20-lug', 1, 5)], '2026-12-27'), []));
