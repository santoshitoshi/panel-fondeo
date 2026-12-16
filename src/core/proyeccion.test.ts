import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearProviders } from '../providers/index.ts';
import type { Venta } from '../domain/types.ts';
import { sumarDias } from '../domain/fechas.ts';
import { ventasSemanalesPromedio } from './metricas.ts';
import { PESOS_SEMANAS, proyectar, SEMANAS_BANDA, SEMANAS_PROYECCION } from './proyeccion.ts';
import { temporadaDeSector } from './estacionalidad.ts';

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

// --- Horizonte en días (D62) ---
import { HORIZONTES, proyectarHorizonte } from './proyeccion.ts';
import type { ResumenPrestamo } from './prestamo.ts';

const prestamoResumen = (extra: Partial<ResumenPrestamo> = {}): ResumenPrestamo => ({
  montoOtorgado: 0, totalAPagar: 0, cuotaSemanal: 100_000, fechaOtorgado: '2026-09-01', pagado: 0, saldo: 2_000_000, cuotasTotales: 20,
  cuotasPagadas: 0, cuotasAtrasadas: 0, proximoPago: '2026-12-20', saldado: false, fechaSaldo: '2027-04-25', ...extra,
});
const base = () => proyectar(semanas(300_000, 300_000, 300_000, 300_000, 200_000, 400_000, 300_000, 300_000), 100_000, RANGO)!;

test('horizontes: 60, 90 y 120 días', () => {
  assert.deepEqual([...HORIZONTES], [60, 90, 120]);
});

test('horizonte: las ventas proyectadas son la semana estimada por los días / 7, en enteros', () => {
  const h = proyectarHorizonte(base(), prestamoResumen(), CORTE, 90);
  assert.equal(h.dias, 90);
  assert.equal(h.hasta, sumarDias(CORTE, 90));
  // 300.000 por semana: en 90 días 300.000 * 90 / 7 = 3.857.142,86 -> 3.857.143
  assert.equal(h.ventas.central, 3_857_143);
  assert.equal(h.ventas.bajo, Math.round((200_000 * 90) / 7));
  assert.equal(h.ventas.alto, Math.round((400_000 * 90) / 7));
  assert.ok(Number.isInteger(h.ventas.central));
});

test('horizonte: la banda se abre con los días (el ancho crece con el horizonte)', () => {
  const ancho = (d: number) => { const h = proyectarHorizonte(base(), prestamoResumen(), CORTE, d); return h.ventas.alto - h.ventas.bajo; };
  assert.ok(ancho(60) < ancho(90));
  assert.ok(ancho(90) < ancho(120));
  const h = proyectarHorizonte(base(), prestamoResumen(), CORTE, 120);
  const anchos = h.puntos.map((p) => p.alto - p.bajo);
  assert.deepEqual(anchos, [...anchos].sort((a, b) => a - b));
  assert.equal(anchos[0], 0); // hoy no hay incertidumbre
});

test('horizonte: los puntos van de hoy al último día, cada 7 días, y el último cae justo en el horizonte', () => {
  const h = proyectarHorizonte(base(), prestamoResumen(), CORTE, 60);
  assert.deepEqual(h.puntos.map((p) => p.dia), [0, 7, 14, 21, 28, 35, 42, 49, 56, 60]);
  assert.equal(h.puntos[0]!.fecha, CORTE);
  assert.equal(h.puntos.at(-1)!.central, h.ventas.central);
  assert.equal(h.puntos.at(-1)!.obligacion, h.obligacion);
});

test('horizonte: la cobertura es lo proyectado contra las cuotas que vencen en el horizonte', () => {
  const h = proyectarHorizonte(base(), prestamoResumen(), CORTE, 70);
  // 10 cuotas de 100.000 en 70 días; 3.000.000 de ventas -> 3,0x
  assert.equal(h.obligacion, 1_000_000);
  assert.equal(h.cobertura!.central, 3);
  assert.equal(h.estadoCentral, 'ok');
  assert.equal(h.estadoBajo, 'atencion'); // 2.000.000 / 1.000.000 = 2,0x
});

test('horizonte: las cuotas atrasadas suman a lo que hay que cubrir', () => {
  const h = proyectarHorizonte(base(), prestamoResumen({ cuotasAtrasadas: 2 }), CORTE, 70);
  assert.equal(h.obligacion, 1_200_000);
});

test('horizonte: lo que hay que cubrir nunca supera el saldo; el préstamo se salda dentro del horizonte', () => {
  const h = proyectarHorizonte(base(), prestamoResumen({ saldo: 300_000, fechaSaldo: sumarDias(CORTE, 21) }), CORTE, 120);
  assert.equal(h.obligacion, 300_000);
  assert.equal(h.saldaEnHorizonte, true);
  assert.equal(h.fechaSaldo, sumarDias(CORTE, 21));
});

test('horizonte: si el saldo es posterior al horizonte, no se salda dentro', () => {
  const h = proyectarHorizonte(base(), prestamoResumen({ fechaSaldo: sumarDias(CORTE, 200) }), CORTE, 120);
  assert.equal(h.saldaEnHorizonte, false);
});

test('horizonte: con el préstamo saldado no hay cuotas que cubrir ni cobertura', () => {
  const h = proyectarHorizonte(base(), prestamoResumen({ saldado: true, saldo: 0, fechaSaldo: '2026-11-01' }), CORTE, 90);
  assert.equal(h.obligacion, 0);
  assert.equal(h.cobertura, null);
  assert.equal(h.estadoCentral, null);
  assert.equal(h.saldado, true);
});

test('horizonte: días inválidos', () => {
  for (const d of [0, -5, 30.5, NaN]) assert.throws(() => proyectarHorizonte(base(), prestamoResumen(), CORTE, d), RangeError);
});

// --- Temporada (D134) ----------------------------------------------------------------------------------------

const TURISMO = temporadaDeSector('turismo');
/** Cuatro semanas completas de temporada baja (40%) que terminan el 25 de octubre, con 40.000 centavos cada una. */
const BAJA = { desde: '2026-09-28', hasta: '2026-10-25' };
const ventasBaja = [0, 1, 2, 3].map((i) => v(sumarDias(BAJA.hasta, -7 * i - 3), 40_000));

test('D134: sin temporada la proyección no cambia', () => {
  const p = proyectar(ventasBaja, 10_000, BAJA)!;
  assert.equal(p.temporada, null);
  assert.equal(p.ventasSemanales.central, 40_000);
  assert.deepEqual(p.base, p.ventasSemanales);
});

test('D134: en temporada baja, con las próximas 4 semanas todavía bajas, estima lo mismo que se viene vendiendo', () => {
  const agosto = { desde: '2026-08-03', hasta: '2026-08-30' };
  const ventas = [0, 1, 2, 3].map((i) => v(sumarDias(agosto.hasta, -7 * i - 3), 40_000));
  const q = proyectar(ventas, 10_000, agosto, TURISMO)!;
  assert.equal(q.base.central, 100_000); // 40.000 al 40% son 100.000 en temporada alta
  assert.equal(q.ventasSemanales.central, 40_000);
});

test('D134: si las próximas semanas son de temporada alta, la estimación sube', () => {
  const corte = '2026-11-29'; // las 4 semanas siguientes: 1 día al 55% y 27 al 100%
  const rango = { desde: '2026-11-02', hasta: corte };
  const ventas = [0, 1, 2, 3].map((i) => v(sumarDias(corte, -7 * i - 3), 55_000));
  const p = proyectar(ventas, 10_000, rango, TURISMO)!;
  assert.equal(p.base.central, 100_000);
  assert.equal(p.ventasSemanales.central, Math.round((100_000 * (55 + 27 * 100)) / (28 * 100)));
  assert.equal(p.cobertura.central, p.ventasSemanales.central / 10_000);
  assert.equal(p.historial.at(-1)!.total, 55_000); // el historial sigue siendo lo vendido de verdad
});

test('D134: el horizonte suma cada día con su temporada', () => {
  const corte = '2026-11-29';
  const ventas = [0, 1, 2, 3].map((i) => v(sumarDias(corte, -7 * i - 3), 55_000));
  const p = proyectar(ventas, 10_000, { desde: '2026-11-02', hasta: corte }, TURISMO)!;
  const prestamo = { saldado: false, saldo: 1_000_000, cuotasAtrasadas: 0, cuotaSemanal: 10_000, fechaSaldo: '2027-12-01' } as ResumenPrestamo;
  const h = proyectarHorizonte(p, prestamo, corte, 60);
  assert.equal(h.ventas.central, Math.round((100_000 * (55 + 59 * 100)) / 700));
  assert.equal(h.puntos[0]!.central, 0);
});
