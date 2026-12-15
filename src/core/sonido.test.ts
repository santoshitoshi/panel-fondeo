import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MIN_ENTRE_POPS_MS, PARAMETROS_POP, puedeSonar, serializarSonidoActivo, sonidoActivoDesdeGuardado } from './sonido.ts';

test('los tres pops duran entre 120 y 180 ms, con volumen bajo y ataque sin clic', () => {
  for (const p of Object.values(PARAMETROS_POP)) {
    assert.ok(p.duracion >= 0.12 && p.duracion <= 0.18);
    assert.ok(p.volumen > 0 && p.volumen <= 0.1);
    assert.ok(p.ataque >= 0.005 && p.ataque < p.duracion / 2);
  }
});

test('el pop de entrada sube de tono, el de "Listo" baja y el corto sube poco', () => {
  const { subida, bajada, corto } = PARAMETROS_POP;
  assert.ok(subida.hastaHz > subida.desdeHz);
  assert.ok(bajada.hastaHz < bajada.desdeHz);
  assert.ok(corto.hastaHz > corto.desdeHz && corto.hastaHz - corto.desdeHz < subida.hastaHz - subida.desdeHz);
});

test('puedeSonar: el primero suena y no se repite antes de 150 ms', () => {
  assert.equal(puedeSonar(null, 0), true);
  assert.equal(puedeSonar(1_000, 1_000 + MIN_ENTRE_POPS_MS - 1), false);
  assert.equal(puedeSonar(1_000, 1_000 + MIN_ENTRE_POPS_MS), true);
});

test('la preferencia está activada por defecto y solo "0" la silencia', () => {
  assert.equal(sonidoActivoDesdeGuardado(null), true);
  assert.equal(sonidoActivoDesdeGuardado('1'), true);
  assert.equal(sonidoActivoDesdeGuardado('basura'), true);
  assert.equal(sonidoActivoDesdeGuardado('0'), false);
});

test('la preferencia se guarda y se vuelve a leer igual', () => {
  for (const activo of [true, false]) assert.equal(sonidoActivoDesdeGuardado(serializarSonidoActivo(activo)), activo);
});
