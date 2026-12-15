import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cargarCartera, telefonosDe } from './cargarCartera.ts';

const ORIGINALES = ['c-salon', 'c-restaurante', 'c-ganaderia', 'c-lavadero'];

test('cargarCartera: arma la cartera del mock; los 4 originales quedan en el orden de D12', async () => {
  const informe = await cargarCartera();
  assert.equal(informe.fechaCorte, '2026-12-13');
  assert.equal(informe.cartera.length, 16);
  assert.deepEqual(informe.cartera.map((f) => f.clienteId).filter((id) => ORIGINALES.includes(id)), ORIGINALES);
  assert.deepEqual(informe.clientes.map((c) => c.clienteId), informe.cartera.map((f) => f.clienteId));
});

test('cargarCartera: los escenarios de PLAN llegan a la UI (salón con caída, restaurante con conciliación)', async () => {
  const { clientes } = await cargarCartera();
  const tipos = (id: string) => clientes.find((c) => c.clienteId === id)?.alertas.map((a) => a.tipo);
  assert.deepEqual(tipos('c-salon'), ['caida_ventas']);
  assert.deepEqual(tipos('c-restaurante'), ['conciliacion']);
  assert.deepEqual(tipos('c-lavadero'), []);
  assert.deepEqual(tipos('c-ganaderia'), []);
});

test('cargarCartera: el informe sobrevive a JSON.stringify (es lo que cruza de servidor a navegador)', async () => {
  const informe = await cargarCartera();
  assert.deepEqual(JSON.parse(JSON.stringify(informe)), informe);
});

test('cargarCartera: el informe de cada comercio trae préstamo, renovación y proyección (D34)', async () => {
  const { clientes } = await cargarCartera();
  const de = (id: string) => clientes.find((c) => c.clienteId === id)!;
  assert.equal(de('c-ganaderia').renovacion.candidato, true);
  assert.equal(de('c-ganaderia-4').estadoPrestamo.saldado, true);
  assert.equal(de('c-lavadero-4').estadoPrestamo.cuotasAtrasadas, 2);
  assert.ok(clientes.every((c) => c.proyeccion !== null && c.productoTop !== null));
});

test('cargarCartera: las cuotas atrasadas llegan a la UI (D30)', async () => {
  const { cartera } = await cargarCartera();
  const estado = (id: string) => cartera.find((f) => f.clienteId === id)?.estado;
  assert.equal(estado('c-lavadero-3'), 'atencion');
  assert.equal(estado('c-lavadero-4'), 'riesgo');
  assert.equal(estado('c-lavadero'), 'ok'); // un original sigue sano
});

test('D36: hay exactamente 3 candidatos a renovar, cada uno en un rubro distinto', async () => {
  const { clientes } = await cargarCartera();
  const candidatos = clientes.filter((c) => c.renovacion.candidato);
  assert.deepEqual(candidatos.map((c) => c.clienteId).sort(), ['c-ganaderia', 'c-lavadero-2', 'c-restaurante-4']);
  assert.equal(new Set(candidatos.map((c) => c.rubro)).size, 3);
});

test('D36: un comercio con el préstamo saldado y caída de ventas puede aplicar pero no es candidato', async () => {
  const { clientes } = await cargarCartera();
  const c = clientes.find((x) => x.clienteId === 'c-ganaderia-4')!;
  assert.equal(c.estadoPrestamo.saldado, true);
  assert.equal(c.renovacion.yaElegible, true);
  assert.equal(c.renovacion.candidato, false);
  assert.deepEqual(c.renovacion.motivos, ['caida_ventas']);
});

test('telefonosDe: devuelve el teléfono ficticio (555-01xx) de cada comercio conocido y omite los desconocidos', async () => {
  const t = await telefonosDe(['c-lavadero', 'c-no-existe']);
  assert.deepEqual(Object.keys(t), ['c-lavadero']);
  assert.match(t['c-lavadero']!, /^\+1 787-555-01\d\d$/);
});
