import { test } from 'node:test';
import assert from 'node:assert/strict';
import { matizDelPunto } from './matizPunto.ts';

test('ventas: índigo salvo que el tono sea semántico', () => {
  assert.equal(matizDelPunto('ventas', 'neutro'), 'indigo');
  assert.equal(matizDelPunto('ventas', 'positivo'), 'verde');
  assert.equal(matizDelPunto('ventas', 'atencion'), 'ambar');
  assert.equal(matizDelPunto('ventas', 'riesgo'), 'rojo');
});

test('canal es cian y producto es violeta, sin importar el tono', () => {
  for (const tono of ['positivo', 'neutro', 'atencion', 'riesgo'] as const) {
    assert.equal(matizDelPunto('canal', tono), 'cian');
    assert.equal(matizDelPunto('producto', tono), 'violeta');
  }
});

test('pagos y alertas siguen el tono; sin tono semántico quedan en gris', () => {
  for (const tema of ['pagos', 'alertas'] as const) {
    assert.equal(matizDelPunto(tema, 'positivo'), 'verde');
    assert.equal(matizDelPunto(tema, 'atencion'), 'ambar');
    assert.equal(matizDelPunto(tema, 'riesgo'), 'rojo');
    assert.equal(matizDelPunto(tema, 'neutro'), 'gris');
  }
});
