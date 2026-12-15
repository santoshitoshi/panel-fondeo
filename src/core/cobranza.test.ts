import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Cliente, Pago } from '../domain/types.ts';
import { cobranzaSemanal, comparacionMensual, fraseResumen, mismoDiaMesAnterior, saludoPorHora, type CobranzaCliente } from './cobranza.ts';

// Cuota de $1.000 los lunes desde 2026-11-02 (vencen 11-09, 11-16, ...); total $3.500: 4 cuotas, la última de $500.
const cliente: Cliente = {
  id: 'c1', nombre: 'Uno', rubro: 'restaurante',
  prestamo: { montoOtorgado: 300_000, totalAPagar: 350_000, cuotaSemanal: 100_000, fechaInicio: '2026-11-02' },
};
let n = 0;
const pago = (fecha: string, monto = 100_000): Pago => ({ id: `p${n++}`, clienteId: 'c1', fecha, monto });
const datos = (pagos: Pago[]): CobranzaCliente[] => [{ cliente, pagos }];

test('cobranzaSemanal: semanas lunes-domingo, esperado por vencimientos y cobrado por pagos; la última llega hasta el corte', () => {
  // Corte miércoles 2026-12-02: semanas que terminan el 11-15, 11-22, 11-29 y la parcial 11-30..12-02.
  const s = cobranzaSemanal(datos([pago('2026-11-09'), pago('2026-11-17'), pago('2026-11-17', 50_000)]), '2026-12-02', 4);
  assert.deepEqual(s.map((x) => [x.inicio, x.fin]), [['2026-11-09', '2026-11-15'], ['2026-11-16', '2026-11-22'], ['2026-11-23', '2026-11-29'], ['2026-11-30', '2026-12-02']]);
  assert.deepEqual(s.map((x) => x.esperado), [100_000, 100_000, 100_000, 50_000]); // la cuota final, del 11-30, es por el resto
  assert.deepEqual(s.map((x) => x.cobrado), [100_000, 150_000, 0, 0]);
});

test('cobranzaSemanal: no cuenta lo posterior al corte y el saldo al cierre baja con los pagos', () => {
  const s = cobranzaSemanal(datos([pago('2026-11-09'), pago('2026-12-01'), pago('2026-12-20')]), '2026-12-02', 4);
  assert.deepEqual(s.map((x) => x.saldoAlCierre), [250_000, 250_000, 250_000, 150_000]);
});

test('cobranzaSemanal: un préstamo que aún no empezó no suma saldo ni esperado', () => {
  const s = cobranzaSemanal(datos([]), '2026-10-28', 2);
  assert.deepEqual(s.map((x) => [x.esperado, x.cobrado, x.saldoAlCierre]), [[0, 0, 0], [0, 0, 0]]);
});

test('mismoDiaMesAnterior: mismo día del mes anterior; si no existe, el último; cruza el año', () => {
  assert.equal(mismoDiaMesAnterior('2026-12-13'), '2026-11-13');
  assert.equal(mismoDiaMesAnterior('2026-03-31'), '2026-02-28');
  assert.equal(mismoDiaMesAnterior('2028-03-30'), '2028-02-29');
  assert.equal(mismoDiaMesAnterior('2026-01-15'), '2025-12-15');
});

test('comparacionMensual: cobrado del mes contra el mismo tramo del mes anterior y saldo contra el de ese día', () => {
  const pagos = [pago('2026-11-09'), pago('2026-12-01'), pago('2026-12-07', 50_000)];
  const c = comparacionMensual(datos(pagos), '2026-12-13');
  assert.equal(c.cobradoMes, 150_000);
  assert.equal(c.cobradoMesAnterior, 100_000); // 1 al 13 de noviembre: solo el del 11-09
  assert.equal(c.variacionCobrado, 0.5);
  assert.equal(c.saldo, 100_000);
  assert.equal(c.saldoMesAnterior, 250_000); // al 11-13 había pagado $1.000
  assert.equal(c.variacionSaldo, -0.6);
});

test('comparacionMensual: sin base el mes anterior la variación es null', () => {
  const c = comparacionMensual(datos([pago('2026-12-01')]), '2026-12-13');
  assert.equal(c.cobradoMesAnterior, 0);
  assert.equal(c.variacionCobrado, null);
});

test('saludoPorHora: días hasta el mediodía, tardes hasta las 19 y noches el resto', () => {
  assert.equal(saludoPorHora(0), 'Buenas noches');
  assert.equal(saludoPorHora(5), 'Buen día');
  assert.equal(saludoPorHora(11), 'Buen día');
  assert.equal(saludoPorHora(12), 'Buenas tardes');
  assert.equal(saludoPorHora(18), 'Buenas tardes');
  assert.equal(saludoPorHora(19), 'Buenas noches');
});

test('fraseResumen: concuerda singular y plural, y dice cuando no hay nada pendiente', () => {
  assert.equal(fraseResumen(5, 3), '5 comercios requieren atención hoy · 3 candidatos a renovar');
  assert.equal(fraseResumen(1, 1), '1 comercio requiere atención hoy · 1 candidato a renovar');
  assert.equal(fraseResumen(0, 2), 'Ningún comercio requiere atención hoy · 2 candidatos a renovar');
  assert.equal(fraseResumen(0, 0), 'Ningún comercio requiere atención hoy · Sin candidatos a renovar');
});
