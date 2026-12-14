import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearProviders } from '../providers/index.ts';
import type { Pago, Prestamo } from '../domain/types.ts';
import { sumarDias } from '../domain/fechas.ts';
import { evaluarAlertas, type Alerta } from './alertas.ts';
import { evaluarRenovacion, UMBRAL_RENOVACION_PCT } from './renovacion.ts';

// 11 cuotas (10 de $1.000 y una de $500) desde el 2026-11-02. El 70% de 1.050.000 es 735.000: se cruza con la cuota 8.
const PRESTAMO: Prestamo = { montoOtorgado: 900_000, totalAPagar: 1_050_000, cuotaSemanal: 100_000, fechaInicio: '2026-11-02' };
const CORTE = '2026-12-13';

let seq = 0;
const pago = (fecha: string, monto = 100_000): Pago => ({ id: `p${seq++}`, clienteId: 'x', fecha, monto });
const aTiempo = (n: number, prestamo = PRESTAMO): Pago[] =>
  Array.from({ length: n }, (_, i) => pago(sumarDias(prestamo.fechaInicio, 7 * (i + 1)), prestamo.cuotaSemanal));
const alertaConciliacion: Alerta = { tipo: 'conciliacion', severidad: 'riesgo', evidencia: { semanas: [] } };
const alertaPagos: Alerta = { tipo: 'pagos_atrasados', severidad: 'atencion', evidencia: { cuotasAtrasadas: 1, cuotaSemanal: 1, montoAtrasado: 1 } };

test('el umbral es 70% del total a pagar (D31)', () => {
  assert.equal(UMBRAL_RENOVACION_PCT, 70);
});

test('todavía no llega al 70%: la fecha es el vencimiento de la cuota que lo cruza', () => {
  const r = evaluarRenovacion(PRESTAMO, aTiempo(5), [], CORTE);
  assert.equal(r.montoUmbral, 735_000);
  assert.equal(r.yaElegible, false);
  assert.equal(r.candidato, false);
  assert.equal(r.fechaElegible, '2026-12-28'); // cuota 8: 11-02 + 56 días
  assert.ok(Math.abs(r.fraccionPagada - 500_000 / 1_050_000) < 1e-12);
});

test('cada cuota atrasada corre la fecha de elegibilidad 7 días', () => {
  const r = evaluarRenovacion(PRESTAMO, aTiempo(3), [], CORTE); // 2 atrasadas
  assert.equal(r.fechaElegible, '2027-01-11');
});

test('al cruzar el 70%: puede aplicar, la fecha es la del pago que lo cruzó, y sin alertas es candidato', () => {
  const r = evaluarRenovacion(PRESTAMO, aTiempo(8), [], '2026-12-28');
  assert.equal(r.yaElegible, true);
  assert.equal(r.fechaElegible, '2026-12-28');
  assert.equal(r.candidato, true);
  assert.deepEqual(r.motivos, []);
});

test('el borde es inclusivo: exactamente 70% ya puede aplicar; un centavo menos, no', () => {
  const p: Prestamo = { ...PRESTAMO, totalAPagar: 1_000_000 };
  assert.equal(evaluarRenovacion(p, aTiempo(7, p), [], '2027-01-01').yaElegible, true); // 700.000 de 1.000.000
  assert.equal(evaluarRenovacion(p, aTiempo(6, p), [], '2027-01-01').yaElegible, false);
  // 70% de 1.000.001 es 700.000,7: el umbral se redondea hacia arriba, 700.001.
  const impar: Prestamo = { ...PRESTAMO, totalAPagar: 1_000_001 };
  const r = evaluarRenovacion(impar, [pago('2026-11-09', 700_000)], [], CORTE);
  assert.equal(r.montoUmbral, 700_001);
  assert.equal(r.yaElegible, false);
});

test('un pago grande o parcial cruza el umbral en su propia fecha', () => {
  const r = evaluarRenovacion(PRESTAMO, [pago('2026-11-09', 400_000), pago('2026-11-16', 340_000)], [], CORTE);
  assert.equal(r.yaElegible, true);
  assert.equal(r.fechaElegible, '2026-11-16'); // 740.000 acumulados
});

test('puede aplicar pero con alertas: no es candidato y se dice por qué', () => {
  const r = evaluarRenovacion(PRESTAMO, aTiempo(8), [alertaConciliacion, alertaPagos], '2026-12-28');
  assert.equal(r.yaElegible, true);
  assert.equal(r.candidato, false);
  assert.deepEqual(r.motivos, ['conciliacion', 'pagos_atrasados']);
});

test('sin motivos cuando todavía no puede aplicar: no hay nada que recomendar', () => {
  assert.deepEqual(evaluarRenovacion(PRESTAMO, aTiempo(5), [alertaConciliacion], CORTE).motivos, []);
});

test('un préstamo saldado puede aplicar desde que cruzó el 70%, no desde que saldó', () => {
  const pagos = [...aTiempo(10), pago('2027-01-18', 50_000)];
  const r = evaluarRenovacion(PRESTAMO, pagos, [], '2027-02-01');
  assert.equal(r.yaElegible, true);
  assert.equal(r.fechaElegible, '2026-12-28');
  assert.equal(r.fraccionPagada, 1);
  assert.equal(r.candidato, true);
});

test('sin préstamo (total 0) no hay renovación posible', () => {
  const r = evaluarRenovacion({ ...PRESTAMO, totalAPagar: 0 }, [], [], CORTE);
  assert.equal(r.yaElegible, false);
  assert.equal(r.candidato, false);
  assert.equal(r.fechaElegible, null);
});

test('los pagos posteriores al corte no cuentan para elegibilidad', () => {
  const r = evaluarRenovacion(PRESTAMO, [...aTiempo(5), pago('2026-12-14', 400_000)], [], CORTE);
  assert.equal(r.yaElegible, false);
});

// ---------- Mock ----------

async function renovacionMock(id: string) {
  const p = crearProviders('mock');
  const hasta = p.fechaCorte();
  const rango = { desde: sumarDias(hasta, -119), hasta };
  const c = (await p.clientes.obtener(id))!;
  const [ventas, depositos, pagos] = await Promise.all([
    p.ventas.ventas(id, rango), p.banco.depositos(id, rango), p.pagos.pagos(id, { desde: c.prestamo.fechaInicio, hasta }),
  ]);
  const alertas = evaluarAlertas(c, ventas, depositos, rango, pagos);
  return evaluarRenovacion(c.prestamo, pagos, alertas, hasta);
}

test('mock: la ganadería sana ya cruzó el 70% y es candidata a renovar', async () => {
  const r = await renovacionMock('c-ganaderia');
  assert.equal(r.yaElegible, true);
  assert.equal(r.fechaElegible, '2026-12-07');
  assert.equal(r.candidato, true);
});

test('mock: el restaurante puede aplicar pero tiene la alerta de conciliación: no es candidato', async () => {
  const r = await renovacionMock('c-restaurante');
  assert.equal(r.yaElegible, true);
  assert.equal(r.candidato, false);
  assert.deepEqual(r.motivos, ['conciliacion']);
});

test('mock: lavadero y salón todavía no llegan al 70%, con fechas futuras', async () => {
  const lavadero = await renovacionMock('c-lavadero');
  assert.equal(lavadero.yaElegible, false);
  assert.equal(lavadero.fechaElegible, '2027-03-09');
  const salon = await renovacionMock('c-salon');
  assert.equal(salon.yaElegible, false);
  assert.equal(salon.fechaElegible, '2027-01-16');
});

test('mock D28: candidatos, saldados y atrasados de los comercios nuevos', async () => {
  for (const id of ['c-lavadero-2', 'c-restaurante-4']) {
    assert.equal((await renovacionMock(id)).candidato, true, id);
  }
  const atrasado = await renovacionMock('c-lavadero-4'); // 2 cuotas atrasadas
  assert.equal(atrasado.candidato, false);
  const nuevo = await renovacionMock('c-ganaderia-2'); // préstamo de noviembre
  assert.equal(nuevo.yaElegible, false);
});

test('mock D36: Salón Luna todavía no cruzó el 70% (no es candidato)', async () => {
  const r = await renovacionMock('c-salon-4');
  assert.equal(r.yaElegible, false);
  assert.equal(r.candidato, false);
});
