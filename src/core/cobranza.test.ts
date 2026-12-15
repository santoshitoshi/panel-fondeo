import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Cliente, Pago } from '../domain/types.ts';
import {
  cobranzaSemanal, comparacionMensual, fraseResumen, leerSemanas, momentoDeFecha, textoSinAcciones, tituloAcciones, mismoDiaMesAnterior, porcentajeCobranza, saludoPorHora, SEMANAS_COBRANZA, SEMANAS_PREDETERMINADAS,
  tendenciasDeKpi, textoCumplimiento, type CobranzaCliente,
} from './cobranza.ts';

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

// Préstamo largo: $10.000 en 10 cuotas de $1.000 los lunes desde 2026-11-02 (vencen 11-09, 11-16, 11-23, 11-30, 12-07, 12-14, ...).
const largo: Cliente = {
  id: 'c2', nombre: 'Dos', rubro: 'restaurante',
  prestamo: { montoOtorgado: 800_000, totalAPagar: 1_000_000, cuotaSemanal: 100_000, fechaInicio: '2026-11-02' },
};
const pagoLargo = (fecha: string, monto = 100_000): Pago => ({ id: `q${n++}`, clienteId: 'c2', fecha, monto });
const datosLargo = (pagos: Pago[]): CobranzaCliente[] => [{ cliente: largo, pagos }];

test('comparacionMensual: cobrado y esperado del mes (del 1 al corte) contra el mismo tramo del mes anterior; saldo contra el de ese día', () => {
  const pagos = [pagoLargo('2026-11-09'), pagoLargo('2026-12-01'), pagoLargo('2026-12-07', 50_000)];
  const c = comparacionMensual(datosLargo(pagos), '2026-12-13');
  assert.equal(c.cobradoMes, 150_000);
  assert.equal(c.cobradoMesAnterior, 100_000); // 1 al 13 de noviembre: solo el del 11-09
  assert.equal(c.esperadoMes, 100_000); // vence el 12-07; el 12-14 es posterior al corte
  assert.equal(c.esperadoMesAnterior, 100_000); // vence el 11-09
  assert.equal(c.porcentajeEsperado, 1.5);
  assert.equal(c.porcentajeEsperadoAnterior, 1);
  assert.equal(c.saldo, 750_000);
  assert.equal(c.saldoMesAnterior, 900_000); // al 11-13 había pagado $1.000
  assert.equal(c.variacionSaldo, (750_000 - 900_000) / 900_000);
});

test('comparacionMensual: la cuota que vence el día del corte cuenta como esperada', () => {
  const c = comparacionMensual(datosLargo([pagoLargo('2026-12-07')]), '2026-12-07');
  assert.equal(c.esperadoMes, 100_000);
  assert.equal(c.porcentajeEsperado, 1);
});

test('comparacionMensual: sin cuotas vencidas en el tramo no hay porcentaje de lo esperado; sin saldo anterior no hay variación', () => {
  const c = comparacionMensual(datosLargo([pagoLargo('2026-12-01')]), '2026-11-05');
  assert.equal(c.esperadoMes, 0);
  assert.equal(c.porcentajeEsperado, null);
  assert.equal(c.saldoMesAnterior, 0); // el préstamo empezó el 11-02: el 10-05 todavía no existía
  assert.equal(c.variacionSaldo, null);
});

test('cobrado y saldo no se intercambian: los números de cada KPI salen de su propio campo (D68)', () => {
  // El cobrado sube y el saldo baja: valores distintos para que un cruce se note.
  const pagos = [pagoLargo('2026-11-09'), pagoLargo('2026-12-01'), pagoLargo('2026-12-07', 50_000)];
  const datos = datosLargo(pagos);
  const semanas = cobranzaSemanal(datos, '2026-12-13', 4);
  const mensual = comparacionMensual(datos, '2026-12-13');
  const k = tendenciasDeKpi(semanas, mensual);
  assert.deepEqual(k.cobrado.tendencia, semanas.map((s) => s.cobrado));
  assert.deepEqual(k.saldo.tendencia, semanas.map((s) => s.saldoAlCierre));
  assert.equal(k.saldo.variacion, mensual.variacionSaldo);
  assert.ok(k.saldo.variacion !== null && k.saldo.variacion < 0, 'el saldo bajó');
  assert.equal(k.cobrado.porcentajeEsperado, mensual.porcentajeEsperado);
  assert.equal(k.cobrado.porcentajeEsperado, 1.5);
  assert.notDeepEqual(k.cobrado.tendencia, k.saldo.tendencia);
});

test('tendenciasDeKpi: la mini línea usa las últimas 8 semanas aunque el gráfico muestre 16', () => {
  const semanas = cobranzaSemanal(datosLargo([]), '2026-12-13', 16);
  const k = tendenciasDeKpi(semanas, comparacionMensual(datosLargo([]), '2026-12-13'));
  assert.equal(k.cobrado.tendencia.length, 8);
  assert.deepEqual(k.saldo.tendencia, semanas.slice(-8).map((s) => s.saldoAlCierre));
});

test('textoCumplimiento: "% de lo esperado" y aviso cuando no venció ninguna cuota', () => {
  assert.equal(textoCumplimiento(0.78), '78% de lo esperado');
  assert.equal(textoCumplimiento(1.5), '150% de lo esperado');
  assert.equal(textoCumplimiento(null), 'Sin cuotas vencidas este mes');
});

test('leerSemanas: 4, 8, 12 o 16; cualquier otra cosa cae en 8', () => {
  assert.deepEqual(SEMANAS_COBRANZA, [4, 8, 12, 16]);
  assert.equal(SEMANAS_PREDETERMINADAS, 8);
  assert.equal(leerSemanas('12'), 12);
  assert.equal(leerSemanas('4'), 4);
  assert.equal(leerSemanas(undefined), 8);
  assert.equal(leerSemanas('10'), 8);
  assert.equal(leerSemanas('abc'), 8);
  assert.equal(leerSemanas(['16', '4']), 8);
});

test('porcentajeCobranza: cobrado / esperado de la semana; sin cuotas esa semana no hay porcentaje', () => {
  const semana = { inicio: '2026-12-07', fin: '2026-12-13', esperado: 200_000, cobrado: 150_000, saldoAlCierre: 0 };
  assert.equal(porcentajeCobranza(semana), 0.75);
  assert.equal(porcentajeCobranza({ ...semana, cobrado: 300_000 }), 1.5);
  assert.equal(porcentajeCobranza({ ...semana, esperado: 0 }), null);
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

test('momentoDeFecha: "hoy" en el último día cargado y "al 5 dic" en cualquier otro (D83)', () => {
  assert.equal(momentoDeFecha('2026-12-13', '2026-12-13'), 'hoy');
  assert.equal(momentoDeFecha('2026-12-05', '2026-12-13'), 'al 5 dic');
  assert.equal(momentoDeFecha('2026-11-30', '2026-12-13'), 'al 30 nov');
});

test('fraseResumen: con otra fecha dice "al 5 dic" en vez de "hoy"', () => {
  assert.equal(fraseResumen(2, 3, 'al 5 dic'), '2 comercios requieren atención al 5 dic · 3 candidatos a renovar');
  assert.equal(fraseResumen(0, 0, 'al 5 dic'), 'Ningún comercio requiere atención al 5 dic · Sin candidatos a renovar');
  assert.equal(fraseResumen(1, 1), '1 comercio requiere atención hoy · 1 candidato a renovar');
});

test('tituloAcciones y textoSinAcciones: "de hoy" o "al 5 dic" según el momento', () => {
  assert.equal(tituloAcciones('hoy'), 'Acciones de hoy');
  assert.equal(tituloAcciones('al 5 dic'), 'Acciones al 5 dic');
  assert.equal(textoSinAcciones('hoy'), 'Nada pendiente por hoy.');
  assert.equal(textoSinAcciones('al 5 dic'), 'Nada pendiente al 5 dic.');
});
