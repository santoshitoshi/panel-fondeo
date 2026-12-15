import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cargarCartera, telefonosDe } from './cargarCartera.ts';

const ORIGINALES = ['c-salon', 'c-restaurante', 'c-ganaderia', 'c-lavadero'];

test('cargarCartera: arma la cartera del mock; los 4 originales quedan en el orden de D12', async () => {
  const informe = await cargarCartera();
  assert.equal(informe.fechaCorte, '2026-12-13');
  assert.equal(informe.cartera.length, 32); // 20 + 12 de los sectores nuevos (D86)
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

test('D36, D86: hay exactamente 6 candidatos a renovar (3 originales y 3 de los sectores nuevos), cada uno en un rubro distinto', async () => {
  const { clientes } = await cargarCartera();
  const candidatos = clientes.filter((c) => c.renovacion.candidato);
  assert.deepEqual(candidatos.map((c) => c.clienteId).sort(), ['c-ganaderia', 'c-lavadero-2', 'c-optica', 'c-restaurante-4', 'c-ropa', 'c-tours']);
  assert.equal(new Set(candidatos.map((c) => c.rubro)).size, 6);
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

test('cargarCartera: sin fecha usa el último día cargado y expone qué fechas se pueden elegir (D83)', async () => {
  const informe = await cargarCartera();
  assert.deepEqual(informe.fechasHabilitadas, { desde: '2026-09-12', hasta: '2026-12-13' });
});

test('cargarCartera: con una fecha toda la cartera se recalcula a ese día', async () => {
  const informe = await cargarCartera('2026-11-30');
  assert.equal(informe.fechaCorte, '2026-11-30');
  assert.ok(informe.clientes.every((c) => c.fechaCorte === '2026-11-30'));
  assert.deepEqual(informe.fechasHabilitadas, { desde: '2026-09-12', hasta: '2026-12-13' });
  assert.equal((await cargarCartera('2026-12-13')).fechaCorte, '2026-12-13');
});

test('cargarCartera: una fecha inválida o futura cae en el último día', async () => {
  for (const raro of ['hoy', '2027-05-01', undefined, null, ['2026-11-30', '2026-11-29']]) assert.equal((await cargarCartera(raro)).fechaCorte, '2026-12-13');
});

test('cargarCartera: un comercio con préstamo posterior a la fecha todavía no está en la cartera', async () => {
  const hoy = await cargarCartera();
  const antes = await cargarCartera('2026-10-15'); // c-ganaderia-2 empezó el 2 nov
  assert.ok(hoy.clientes.some((c) => c.clienteId === 'c-ganaderia-2'));
  assert.ok(!antes.clientes.some((c) => c.clienteId === 'c-ganaderia-2'));
  assert.ok(antes.clientes.length < hoy.clientes.length);
  assert.equal(antes.cartera.length, antes.clientes.length);
});

test('cargarCartera: sin 70 días de historia la caída de ventas no se evalúa (no alerta con datos a medias)', async () => {
  const temprano = await cargarCartera('2026-10-01'); // el primer dato es del 16 ago: 46 días
  assert.ok(temprano.clientes.every((c) => !c.alertas.some((a) => a.tipo === 'caida_ventas')));
  const tipos = (await cargarCartera('2026-12-13')).clientes.find((c) => c.clienteId === 'c-salon')?.alertas.map((a) => a.tipo);
  assert.deepEqual(tipos, ['caida_ventas']);
});
