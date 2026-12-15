import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearProviders } from '../providers/index.ts';
import type { Venta } from '../domain/types.ts';
import { sumarDias } from '../domain/fechas.ts';
import { ventasSemanalesPromedio } from './metricas.ts';
import { PESOS_SEMANAS, proyectar, SEMANAS_BANDA, SEMANAS_PROYECCION } from './proyeccion.ts';

const CORTE = '2026-12-13';
const RANGO = { desde: '2026-08-16', hasta: CORTE };
const hace = (dias: number) => sumarDias(CORTE, -dias);
let seq = 0;
const v = (fecha: string, monto: number): Venta => ({ id: `v${seq++}`, clienteId: 'x', fecha, monto, canal: 'caja', medio: 'tarjeta', producto: 'x' });

// Semana i = los 7 días que terminan i semanas antes del corte (0 es la más reciente). Una venta por semana.
const semana = (i: number, monto: number): Venta => v(hace(7 * i + 3), monto);
const semanas = (...montos: number[]): Venta[] => montos.map((m, i) => semana(i, m));

test('las constantes: horizonte de 4 semanas, pesos 4-3-2-1 y banda de 8 semanas (D32)', () => {
  assert.equal(SEMANAS_PROYECCION, 4);
  assert.deepEqual(PESOS_SEMANAS, [4, 3, 2, 1]);
  assert.equal(SEMANAS_BANDA, 8);
});

test('proyección central: promedio ponderado 4-3-2-1 de las últimas 4 semanas, la más reciente pesa más', () => {
  // Semana 0 (reciente) a 3: 100, 200, 300, 400 mil. (4·100 + 3·200 + 2·300 + 1·400) / 10 = 200.000.
  const ventas = semanas(100_000, 200_000, 300_000, 400_000, 500_000, 50_000, 250_000, 300_000);
  const p = proyectar(ventas, 100_000, RANGO)!;
  assert.equal(p.ventasSemanales.central, 200_000);
});

test('banda: la peor y la mejor semana de las últimas 8', () => {
  const ventas = semanas(100_000, 200_000, 300_000, 400_000, 500_000, 50_000, 250_000, 300_000);
  const p = proyectar(ventas, 100_000, RANGO)!;
  assert.equal(p.ventasSemanales.bajo, 50_000);
  assert.equal(p.ventasSemanales.alto, 500_000);
  assert.deepEqual(p.historial.map((s) => s.total), [300_000, 250_000, 50_000, 500_000, 400_000, 300_000, 200_000, 100_000]); // del más viejo al más nuevo
  assert.equal(p.historial.at(-1)!.hasta, CORTE);
  assert.equal(p.historial[0]!.hasta, hace(49));
});

test('cobertura proyectada: ventas semanales proyectadas / cuota, con el estado según los cortes de 3x y 1.5x', () => {
  const ventas = semanas(100_000, 200_000, 300_000, 400_000, 500_000, 50_000, 250_000, 300_000);
  const p = proyectar(ventas, 100_000, RANGO)!;
  assert.deepEqual(p.cobertura, { central: 2, bajo: 0.5, alto: 5 });
  assert.equal(p.estadoCentral, 'atencion'); // 2.0x < 3x
  assert.equal(p.estadoBajo, 'riesgo'); // 0.5x < 1.5x
});

test('estado de la cobertura proyectada: 3x y 1.5x exactos no caen en la categoría de abajo (igual que D21)', () => {
  const en = (m: number) => proyectar(semanas(m, m, m, m), 100_000, RANGO)!.estadoCentral;
  assert.equal(en(300_000), 'ok'); // 3x
  assert.equal(en(299_999), 'atencion');
  assert.equal(en(150_000), 'atencion'); // 1.5x
  assert.equal(en(149_999), 'riesgo');
});

test('redondea al centavo más cercano; el medio va hacia arriba', () => {
  // (4·5 + 3·1 + 2·1 + 0) / 10 = 2,5 -> 3
  assert.equal(proyectar(semanas(5, 1, 1, 0), 100, RANGO)!.ventasSemanales.central, 3);
  // (4·1 + 3·1 + 2·1 + 2) / 10 = 1,1 -> 1
  assert.equal(proyectar(semanas(1, 1, 1, 2), 100, RANGO)!.ventasSemanales.central, 1);
});

test('con solo 4 semanas de datos la banda usa esas 4; con menos no hay proyección', () => {
  const ventas = semanas(100_000, 200_000, 300_000, 400_000);
  const cuatro = proyectar(ventas, 100_000, { desde: hace(27), hasta: CORTE })!;
  assert.equal(cuatro.historial.length, 4);
  assert.equal(cuatro.ventasSemanales.bajo, 100_000);
  assert.equal(cuatro.ventasSemanales.alto, 400_000);
  assert.equal(proyectar(ventas, 100_000, { desde: hace(26), hasta: CORTE }), null); // la cuarta semana quedaría incompleta
});

test('una semana sin ventas cuenta como cero, no se salta', () => {
  const p = proyectar([semana(0, 700_000)], 100_000, RANGO)!;
  assert.equal(p.ventasSemanales.central, 280_000); // 4 · 700.000 / 10
  assert.equal(p.ventasSemanales.bajo, 0);
});

test('sin ventas la proyección es 0 y Riesgo, no un error', () => {
  const p = proyectar([], 100_000, RANGO)!;
  assert.equal(p.ventasSemanales.central, 0);
  assert.equal(p.estadoCentral, 'riesgo');
});

test('una cuota que no es positiva es un error', () => {
  assert.throws(() => proyectar([], 0, RANGO), RangeError);
});

test('las ventas fuera de las 8 semanas no cuentan', () => {
  const p = proyectar([...semanas(100_000, 100_000, 100_000, 100_000), v(hace(60), 9_999_999)], 100_000, RANGO)!;
  assert.equal(p.ventasSemanales.alto, 100_000);
});

// ---------- Mock ----------

async function proyeccionMock(id: string) {
  const p = crearProviders('mock');
  const hasta = p.fechaCorte();
  const rango = { desde: sumarDias(hasta, -119), hasta };
  const c = (await p.clientes.obtener(id))!;
  const ventas = await p.ventas.ventas(id, rango);
  return { ventas, c, proyeccion: proyectar(ventas, c.prestamo.cuotaSemanal, rango)!, hasta };
}

test('mock: el salón, que cayó 40% hace 14 días, se proyecta por debajo del promedio plano de 4 semanas', async () => {
  const { ventas, proyeccion, hasta } = await proyeccionMock('c-salon');
  assert.ok(proyeccion.ventasSemanales.central < Math.round(ventasSemanalesPromedio(ventas, hasta)));
  assert.ok(proyeccion.ventasSemanales.central > proyeccion.ventasSemanales.bajo);
  assert.equal(proyeccion.estadoCentral, 'ok'); // igual cubre la cuota 8 veces
});

test('mock D28: los comercios con cobertura baja se proyectan con el estado que ya tienen', async () => {
  assert.equal((await proyeccionMock('c-ganaderia-3')).proyeccion.estadoCentral, 'atencion');
  assert.equal((await proyeccionMock('c-restaurante-3')).proyeccion.estadoCentral, 'riesgo');
  assert.equal((await proyeccionMock('c-lavadero')).proyeccion.estadoCentral, 'ok');
});

import { posicionEnRango } from './proyeccion.ts';

test('posicionEnRango: dónde cae la estimada entre la peor y la mejor semana, de 0 a 1', () => {
  assert.equal(posicionEnRango(100, 100, 200), 0);
  assert.equal(posicionEnRango(100, 175, 200), 0.75);
  assert.equal(posicionEnRango(100, 200, 200), 1);
  assert.equal(posicionEnRango(100, 100, 100), 0.5); // sin rango: al medio
  assert.equal(posicionEnRango(100, 500, 200), 1); // nunca se sale de la barra
});
