import { test } from 'node:test';
import assert from 'node:assert/strict';
import { leerRedaccion, motivoDeRechazo, type Redaccion } from './redaccion.ts';

const borrador: Redaccion = {
  titular: 'Noviembre fue un mes flojo: las ventas bajaron 12%.',
  puntos: ['Vendió $4,120.00, contra $4,682.00 en octubre (-12%).', 'Pagó 4 cuotas por $1,200.00 y cerró el mes al día.'],
  recomendacion: 'No hay nada urgente: basta con el seguimiento habitual.',
};
const con = (cambios: Partial<Redaccion>): Redaccion => ({ ...borrador, ...cambios });

test('acepta una redacción con otras palabras y las mismas cifras (también $4,120 sin centavos)', () => {
  const r = con({ titular: 'En noviembre las ventas cayeron 12%.', puntos: ['Las ventas fueron de $4,120, frente a $4,682 de octubre (-12%).', 'Hizo 4 pagos, $1,200.00 en total, y terminó al día.'] });
  assert.equal(motivoDeRechazo(borrador, r), null);
});

test('rechaza una cifra inventada: otro monto, otro porcentaje, otro signo, otra unidad o escrita en palabras', () => {
  for (const punto of [
    'Vendió $4,210.00, contra $4,682.00 en octubre (-12%).',
    'Vendió $4,120.00, contra $4,682.00 en octubre (-15%).',
    'Vendió $4,120.00, contra $4,682.00 en octubre (+12%).',
    'Vendió 4,120 cuotas, contra $4,682.00 en octubre.',
    'Vendió $4,120.00, unos quinientos menos que en octubre.',
    'Vendió $4,120.00, la mitad que en octubre.',
    'Vendió $4k, contra $4,682.00 en octubre.',
  ]) assert.equal(motivoDeRechazo(borrador, con({ puntos: [punto, borrador.puntos[1]!] })), 'cifras_distintas', punto);
});

test('una cifra de otro punto no vale: cada texto se compara con el suyo', () => {
  assert.equal(motivoDeRechazo(borrador, con({ puntos: ['Vendió $1,200.00.', borrador.puntos[1]!] })), 'cifras_distintas');
});

test('rechaza el sentido contrario: decir que subió lo que bajó', () => {
  assert.equal(motivoDeRechazo(borrador, con({ titular: 'En noviembre las ventas subieron 12%.' })), 'cifras_distintas');
});

test('leerRedaccion exige la misma forma que el borrador y textos no vacíos ni enormes', () => {
  assert.deepEqual(leerRedaccion(borrador, borrador), borrador);
  for (const crudo of [null, 'x', {}, { ...borrador, puntos: [borrador.puntos[0]] }, { ...borrador, titular: '' }, { ...borrador, titular: 'a'.repeat(601) }, { ...borrador, recomendacion: null }]) {
    assert.equal(leerRedaccion(crudo, borrador), null);
  }
  const sin = { ...borrador, recomendacion: null };
  assert.deepEqual(leerRedaccion({ ...sin }, sin), sin);
});
