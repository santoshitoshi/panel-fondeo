import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COLUMNAS, compactar, DISENIO_PREDETERMINADO, IDS_TARJETAS, leerDisenio, moverTarjeta, redimensionarTarjeta, serializarDisenio } from './disenio.ts';

const de = (d: typeof DISENIO_PREDETERMINADO, id: string) => d.find((t) => t.id === id)!;

test('el diseño predeterminado tiene todas las tarjetas una vez, dentro de las 12 columnas y sin solaparse', () => {
  assert.equal(COLUMNAS, 12);
  assert.deepEqual(DISENIO_PREDETERMINADO.map((t) => t.id).sort(), [...IDS_TARJETAS].sort());
  for (const a of DISENIO_PREDETERMINADO) {
    assert.ok(a.x >= 0 && a.x + a.w <= COLUMNAS && a.w >= 1 && a.h >= 1);
    for (const b of DISENIO_PREDETERMINADO) {
      if (a === b) continue;
      const solapa = a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
      assert.equal(solapa, false, `${a.id} y ${b.id} se solapan`);
    }
  }
});

test('leerDisenio: un texto válido vuelve igual; lo roto o ausente cae en el predeterminado', () => {
  assert.deepEqual(leerDisenio(serializarDisenio(DISENIO_PREDETERMINADO)), DISENIO_PREDETERMINADO);
  const medio = DISENIO_PREDETERMINADO.map((t) => (t.id === 'ventas' ? { ...t, w: 8 } : t));
  assert.deepEqual(leerDisenio(serializarDisenio(medio)), medio);
  const rotos = [null, '', 'no es json', '{}', '[]', '[1,2]', 'null',
    JSON.stringify(DISENIO_PREDETERMINADO.slice(1)),
    JSON.stringify([...DISENIO_PREDETERMINADO, DISENIO_PREDETERMINADO[0]]),
    JSON.stringify(DISENIO_PREDETERMINADO.map((t, i) => (i === 0 ? { ...t, id: 'otra' } : t))),
    JSON.stringify(DISENIO_PREDETERMINADO.map((t, i) => (i === 0 ? { ...t, w: 13 } : t))),
    JSON.stringify(DISENIO_PREDETERMINADO.map((t, i) => (i === 0 ? { ...t, x: 8, w: 6 } : t))),
    JSON.stringify(DISENIO_PREDETERMINADO.map((t, i) => (i === 0 ? { ...t, h: 0 } : t))),
    JSON.stringify(DISENIO_PREDETERMINADO.map((t, i) => (i === 0 ? { ...t, y: 1.5 } : t))),
    JSON.stringify(DISENIO_PREDETERMINADO.map((t, i) => (i === 0 ? { ...t, x: '1' } : t)))];
  for (const r of rotos) assert.deepEqual(leerDisenio(r), DISENIO_PREDETERMINADO, String(r));
});

test('moverTarjeta: mueve en la grilla y no se sale de las columnas ni del tope', () => {
  const alertas = de(DISENIO_PREDETERMINADO, 'alertas');
  const d = moverTarjeta(DISENIO_PREDETERMINADO, 'alertas', 1, 0);
  assert.equal(de(d, 'alertas').x, alertas.x + 1);
  assert.equal(de(moverTarjeta(DISENIO_PREDETERMINADO, 'alertas', -50, 0), 'alertas').x, 0);
  assert.equal(de(moverTarjeta(DISENIO_PREDETERMINADO, 'alertas', 50, 0), 'alertas').x, COLUMNAS - alertas.w);
  assert.equal(de(moverTarjeta(DISENIO_PREDETERMINADO, 'kpis', 0, -5), 'kpis').y, 0);
  assert.equal(moverTarjeta(DISENIO_PREDETERMINADO, 'no-existe', 1, 1), DISENIO_PREDETERMINADO);
});

test('redimensionarTarjeta: respeta mínimos y las 12 columnas', () => {
  const d = redimensionarTarjeta(DISENIO_PREDETERMINADO, 'alertas', 1, 1);
  const a = de(DISENIO_PREDETERMINADO, 'alertas');
  assert.equal(de(d, 'alertas').w, a.w + 1);
  assert.equal(de(d, 'alertas').h, a.h + 1);
  const chica = de(redimensionarTarjeta(DISENIO_PREDETERMINADO, 'alertas', -99, -99), 'alertas');
  assert.ok(chica.w >= 2 && chica.h >= 3);
  const ancha = de(redimensionarTarjeta(DISENIO_PREDETERMINADO, 'renovacion', 99, 0), 'renovacion');
  assert.equal(ancha.x + ancha.w, COLUMNAS);
});

test('moverTarjeta y redimensionarTarjeta no mutan el diseño de entrada', () => {
  const copia = structuredClone(DISENIO_PREDETERMINADO);
  moverTarjeta(DISENIO_PREDETERMINADO, 'ventas', 3, 2);
  redimensionarTarjeta(DISENIO_PREDETERMINADO, 'ventas', -3, 2);
  assert.deepEqual(DISENIO_PREDETERMINADO, copia);
});

const sinSolapes = (d: typeof DISENIO_PREDETERMINADO) =>
  d.every((a) => d.every((b) => a === b || !(a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h)));

test('moverTarjeta hacia abajo y hacia arriba cambia de lugar con la vecina', () => {
  const abajo = moverTarjeta(DISENIO_PREDETERMINADO, 'ventas', 0, 1);
  assert.ok(de(abajo, 'medios').y < de(abajo, 'ventas').y, 'medios queda arriba de ventas');
  assert.equal(de(abajo, 'medios').y, de(DISENIO_PREDETERMINADO, 'ventas').y);
  assert.deepEqual(moverTarjeta(abajo, 'ventas', 0, -1), DISENIO_PREDETERMINADO);
  assert.equal(de(moverTarjeta(DISENIO_PREDETERMINADO, 'conciliacion', 0, 1), 'conciliacion').y, de(DISENIO_PREDETERMINADO, 'conciliacion').y);
});

test('poner una tarjeta al lado de otra y agrandar nunca deja tarjetas solapadas', () => {
  let d = redimensionarTarjeta(DISENIO_PREDETERMINADO, 'ventas', -6, 0);
  assert.ok(sinSolapes(d));
  d = moverTarjeta(redimensionarTarjeta(d, 'medios', -6, 0), 'medios', 6, 0);
  assert.ok(sinSolapes(d));
  assert.equal(de(d, 'medios').y, de(d, 'ventas').y, 'medios sube al lado de ventas');
  d = redimensionarTarjeta(d, 'medios', 0, 3);
  assert.ok(sinSolapes(d));
  assert.deepEqual(compactar(d), d, 'ya está compacto');
});
