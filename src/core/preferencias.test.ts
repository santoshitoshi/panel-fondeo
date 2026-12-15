import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BASE_PX, CLAVE_PREFERENCIAS, PREFERENCIAS_INICIALES, TAMANOS_LETRA, escalaPx, leerPreferencias, serializarPreferencias, remAPx, pxARem } from './preferencias.ts';

test('la escala es 15, 17 y 19 px; Normal es la base', () => {
  assert.equal(escalaPx('normal'), 15);
  assert.equal(escalaPx('grande'), 17);
  assert.equal(escalaPx('muy-grande'), 19);
  assert.equal(BASE_PX, 15);
  assert.deepEqual(TAMANOS_LETRA.map((t) => t.id), ['normal', 'grande', 'muy-grande']);
});

test('rem: 1 rem es 15 px en Normal, y 13 px nunca baja de 13 en Normal', () => {
  assert.equal(pxARem(15), 1);
  assert.ok(Math.abs(remAPx(pxARem(13), 'normal') - 13) < 1e-9);
  assert.ok(remAPx(pxARem(13), 'muy-grande') > 13);
});

test('por defecto: Normal, sonido activado, volumen medio', () => {
  assert.deepEqual(PREFERENCIAS_INICIALES, { letra: 'normal', sonido: true, volumen: 'medio' });
  assert.deepEqual(leerPreferencias(null), PREFERENCIAS_INICIALES);
});

test('guardar y volver a leer devuelve lo mismo', () => {
  const p = { letra: 'muy-grande', sonido: false, volumen: 'alto' } as const;
  assert.deepEqual(leerPreferencias(serializarPreferencias(p)), p);
  assert.match(CLAVE_PREFERENCIAS, /^panel-fondeo:/);
});

test('un guardado dañado o con valores raros cae al valor por defecto campo por campo', () => {
  assert.deepEqual(leerPreferencias('{no es json'), PREFERENCIAS_INICIALES);
  assert.deepEqual(leerPreferencias('[]'), PREFERENCIAS_INICIALES);
  assert.deepEqual(leerPreferencias('{"letra":"enorme","sonido":"si","volumen":"ensordecedor"}'), PREFERENCIAS_INICIALES);
  assert.deepEqual(leerPreferencias('{"letra":"grande"}'), { ...PREFERENCIAS_INICIALES, letra: 'grande' });
  assert.deepEqual(leerPreferencias('{"sonido":false}'), { ...PREFERENCIAS_INICIALES, sonido: false });
});
