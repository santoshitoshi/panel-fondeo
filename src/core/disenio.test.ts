import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  COLUMNAS, compactar, conAlturas, DISENIO_PREDETERMINADO, filasDeAltura, IDS_TARJETAS, leerDisenio, moverTarjeta, redimensionarTarjeta, serializarDisenio, type Disenio,
} from './disenio.ts';

const de = (d: Disenio, id: string) => d.find((t) => t.id === id)!;
const sinSolapes = (d: Disenio) =>
  d.every((a) => d.every((b) => a === b || !(a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h)));

test('el diseño predeterminado: cada tarjeta una vez, en 12 columnas, sin solapes y con los anchos pedidos', () => {
  assert.equal(COLUMNAS, 12);
  assert.deepEqual(DISENIO_PREDETERMINADO.map((t) => t.id).sort(), [...IDS_TARJETAS].sort());
  assert.ok(sinSolapes(DISENIO_PREDETERMINADO));
  for (const t of DISENIO_PREDETERMINADO) assert.ok(t.x >= 0 && t.x + t.w <= COLUMNAS);
  const ancho = (id: string) => de(DISENIO_PREDETERMINADO, id).w;
  for (const id of ['ventas', 'prestamo', 'pagos', 'estimaciones', 'conciliacion']) assert.equal(ancho(id), 12, id);
  for (const id of ['alertas', 'renovacion', 'medios', 'producto']) assert.equal(ancho(id), 6, id);
  assert.equal(de(DISENIO_PREDETERMINADO, 'alertas').y, de(DISENIO_PREDETERMINADO, 'renovacion').y);
  assert.equal(de(DISENIO_PREDETERMINADO, 'medios').y, de(DISENIO_PREDETERMINADO, 'producto').y);
  assert.deepEqual(compactar(DISENIO_PREDETERMINADO), DISENIO_PREDETERMINADO, 'sin huecos verticales');
});

test('leerDisenio: lo guardado ahora vuelve igual (sin altura); lo roto, ausente o de la versión anterior da el predeterminado', () => {
  const medio = DISENIO_PREDETERMINADO.map((t) => (t.id === 'ventas' ? { ...t, w: 8 } : t));
  assert.deepEqual(leerDisenio(serializarDisenio(medio)), medio);
  assert.ok(!serializarDisenio(medio).includes('"h"'), 'la altura no se guarda');
  const versionAnterior = JSON.stringify(DISENIO_PREDETERMINADO.slice(0, 9).map(({ id, x, y, w }) => ({ id, x, y, w, h: 6 })));
  const mal = (cambio: object) => JSON.stringify({ version: 2, tarjetas: DISENIO_PREDETERMINADO.map((t, i) => (i === 0 ? { id: t.id, x: t.x, y: t.y, w: t.w, ...cambio } : { id: t.id, x: t.x, y: t.y, w: t.w })) });
  const rotos = [null, '', 'no es json', '{}', '[]', 'null', '[1,2]', versionAnterior,
    JSON.stringify({ version: 1, tarjetas: DISENIO_PREDETERMINADO }), JSON.stringify({ tarjetas: DISENIO_PREDETERMINADO }),
    JSON.stringify({ version: 2, tarjetas: DISENIO_PREDETERMINADO.slice(1) }),
    JSON.stringify({ version: 2, tarjetas: [...DISENIO_PREDETERMINADO.slice(1), DISENIO_PREDETERMINADO[1]] }),
    mal({ id: 'otra' }), mal({ w: 13 }), mal({ x: 8, w: 6 }), mal({ w: 1 }), mal({ y: 1.5 }), mal({ x: '1' }), mal({ y: -1 })];
  for (const r of rotos) assert.deepEqual(leerDisenio(r), DISENIO_PREDETERMINADO, String(r));
});

test('conAlturas y filasDeAltura: la altura sale del contenido medido más la separación', () => {
  assert.equal(filasDeAltura(120.2, 16), 137);
  assert.equal(filasDeAltura(120, 16), 136);
  assert.equal(filasDeAltura(0, 16), 17);
  const d = conAlturas(DISENIO_PREDETERMINADO, { alertas: 500 });
  assert.equal(de(d, 'alertas').h, 500);
  assert.equal(de(d, 'kpis').h, de(DISENIO_PREDETERMINADO, 'kpis').h);
});

test('compactar: sin huecos ni solapes aunque las alturas cambien, y lo de al lado no frena lo de abajo', () => {
  const d = compactar(conAlturas(DISENIO_PREDETERMINADO, { alertas: 100, renovacion: 300 }));
  assert.ok(sinSolapes(d));
  assert.equal(de(d, 'ventas').y, de(d, 'renovacion').y + 300, 'ventas queda debajo de la más alta');
  const achicada = compactar(conAlturas(DISENIO_PREDETERMINADO, { kpis: 40 }));
  assert.equal(de(achicada, 'alertas').y, 40, 'sube a ocupar el hueco');
});

test('moverTarjeta: mueve de columna sin salirse y cambia de lugar con la vecina de arriba o abajo', () => {
  const alertas = de(DISENIO_PREDETERMINADO, 'alertas');
  assert.equal(de(moverTarjeta(DISENIO_PREDETERMINADO, 'alertas', -50, 0), 'alertas').x, 0);
  assert.equal(de(moverTarjeta(DISENIO_PREDETERMINADO, 'alertas', 50, 0), 'alertas').x, COLUMNAS - alertas.w);
  assert.equal(moverTarjeta(DISENIO_PREDETERMINADO, 'no-existe', 1, 1), DISENIO_PREDETERMINADO);
  const abajo = moverTarjeta(DISENIO_PREDETERMINADO, 'ventas', 0, 1);
  assert.ok(sinSolapes(abajo));
  assert.ok(de(abajo, 'medios').y < de(abajo, 'ventas').y, 'medios queda arriba de ventas');
  assert.deepEqual(moverTarjeta(abajo, 'ventas', 0, -1), DISENIO_PREDETERMINADO);
  assert.equal(de(moverTarjeta(DISENIO_PREDETERMINADO, 'conciliacion', 0, 1), 'conciliacion').y, de(DISENIO_PREDETERMINADO, 'conciliacion').y);
});

test('redimensionarTarjeta cambia solo el ancho, respeta mínimos y las 12 columnas', () => {
  const a = de(DISENIO_PREDETERMINADO, 'alertas');
  const d = redimensionarTarjeta(DISENIO_PREDETERMINADO, 'alertas', 1);
  assert.equal(de(d, 'alertas').w, a.w + 1);
  assert.equal(de(d, 'alertas').h, a.h);
  assert.ok(sinSolapes(d));
  assert.equal(de(redimensionarTarjeta(DISENIO_PREDETERMINADO, 'alertas', -99), 'alertas').w, 3);
  const ancha = de(redimensionarTarjeta(DISENIO_PREDETERMINADO, 'renovacion', 99), 'renovacion');
  assert.equal(ancha.x + ancha.w, COLUMNAS);
});

test('poner una tarjeta al lado de otra nunca deja tarjetas solapadas', () => {
  let d = redimensionarTarjeta(DISENIO_PREDETERMINADO, 'ventas', -6);
  assert.ok(sinSolapes(d));
  assert.equal(de(d, 'producto').y, de(d, 'ventas').y, 'al achicar ventas, producto sube a su lado');
  d = moverTarjeta(d, 'medios', 6, 0);
  assert.ok(sinSolapes(d));
  assert.equal(de(d, 'medios').y, de(d, 'producto').y + de(d, 'producto').h, 'medios queda debajo de producto, sin hueco');
  assert.deepEqual(compactar(d), d, 'ya está compacto');
});

test('las funciones no mutan el diseño de entrada', () => {
  const copia = structuredClone(DISENIO_PREDETERMINADO);
  moverTarjeta(DISENIO_PREDETERMINADO, 'ventas', 3, 1);
  redimensionarTarjeta(DISENIO_PREDETERMINADO, 'ventas', -3);
  compactar(DISENIO_PREDETERMINADO);
  assert.deepEqual(DISENIO_PREDETERMINADO, copia);
});
