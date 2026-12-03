import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseNumber, computeEntry, rank, priceParts, formatBRL, shareText } from '../js/calc.js';

test('parseNumber entende o padrão brasileiro', () => {
  assert.equal(parseNumber('3,49'), 3.49);
  assert.equal(parseNumber('3.49'), 3.49);
  assert.equal(parseNumber('R$ 1.234,56'), 1234.56);
  assert.equal(parseNumber('1.000'), 1000);
  assert.equal(parseNumber('1,5'), 1.5);
  assert.equal(parseNumber('350'), 350);
  assert.equal(parseNumber(' 39,90 '), 39.9);
  assert.ok(Number.isNaN(parseNumber('')));
  assert.ok(Number.isNaN(parseNumber('abc')));
});

test('computeEntry calcula litro e unidade', () => {
  const r = computeEntry({ volume: '350', units: '12', price: '39,90' });
  assert.equal(r.valid, true);
  assert.equal(r.liters, 4.2);
  assert.ok(Math.abs(r.pricePerLiter - 9.5) < 1e-9);
  assert.ok(Math.abs(r.pricePerUnit - 3.325) < 1e-9);
});

test('computeEntry aponta o que falta', () => {
  assert.deepEqual(computeEntry({ volume: '', price: '' }).missing, ['volume', 'price']);
  assert.deepEqual(computeEntry({ volume: '350', price: '0' }).missing, ['price']);
});

test('rank ordena e calcula a diferença para o mesmo volume', () => {
  const r = rank([
    { id: 'a', name: 'Lata', volume: 350, units: 1, price: 3.5 },   // 10,00/L
    { id: 'b', name: 'Litrão', volume: 1000, units: 1, price: 8 },  // 8,00/L
    { id: 'c', name: '', volume: 600, units: 1, price: '' },        // incompleta
  ]);
  assert.equal(r.length, 2);
  assert.equal(r[0].id, 'b');
  assert.equal(r[0].isBest, true);
  assert.equal(r[1].label, 'Lata');
  assert.ok(Math.abs(r[1].percentMore - 0.25) < 1e-9);
  // 350 ml de Litrão custariam R$ 2,80 → a lata custa R$ 0,70 a mais.
  assert.ok(Math.abs(r[1].bestCostSameVolume - 2.8) < 1e-9);
  assert.ok(Math.abs(r[1].extraSameVolume - 0.7) < 1e-9);
});

test('empate marca as duas como mais baratas', () => {
  const r = rank([
    { id: 'a', volume: 350, price: 3.5 },
    { id: 'b', volume: 700, price: 7 },
  ]);
  assert.equal(r[0].isBest && r[1].isBest, true);
});

test('nome vazio vira "Cerveja N" pela posição original', () => {
  const r = rank([{ id: 'x', name: '  ', volume: 350, price: 4 }]);
  assert.equal(r[0].label, 'Cerveja 1');
});

test('formatação', () => {
  assert.deepEqual(priceParts(9.999), { int: '10', cents: '00' });
  assert.deepEqual(priceParts(1234.5), { int: '1.234', cents: '50' });
  assert.equal(formatBRL(9.5), 'R$ 9,50');
  assert.match(shareText(rank([{ id: 'a', name: 'A', volume: 350, price: 3.5 }])), /1º A: R\$ 10,00\/L/);
});
