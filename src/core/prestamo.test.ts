import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Pago, Prestamo } from '../domain/types.ts';
import { sumarDias } from '../domain/fechas.ts';
import { cantidadCuotas, cobradoEnMes, cuotasVencidas, montoDeCuota, proximoPago, resumirPrestamo, vencimiento } from './prestamo.ts';

// Préstamo de 11 cuotas: 10 de $1.000 y una última de $500. Vencen cada 7 días desde el 2026-11-02.
const PRESTAMO: Prestamo = { montoOtorgado: 900_000, totalAPagar: 1_050_000, cuotaSemanal: 100_000, fechaInicio: '2026-11-02' };
const CORTE = '2026-12-13'; // 41 días después del inicio: vencieron 5 cuotas (11-09, 11-16, 11-23, 11-30, 12-07)

let seq = 0;
const pago = (fecha: string, monto = 100_000): Pago => ({ id: `p${seq++}`, clienteId: 'x', fecha, monto });
const aTiempo = (n: number): Pago[] => Array.from({ length: n }, (_, i) => pago(sumarDias(PRESTAMO.fechaInicio, 7 * (i + 1))));

test('cantidadCuotas: redondea hacia arriba; una cuota que no es positiva es un error', () => {
  assert.equal(cantidadCuotas(PRESTAMO), 11);
  assert.equal(cantidadCuotas({ ...PRESTAMO, totalAPagar: 1_000_000 }), 10);
  assert.equal(cantidadCuotas({ ...PRESTAMO, totalAPagar: 0 }), 0);
  assert.throws(() => cantidadCuotas({ ...PRESTAMO, cuotaSemanal: 0 }), RangeError);
});

test('vencimiento: la cuota n vence 7 días × n después del inicio', () => {
  assert.equal(vencimiento(PRESTAMO, 1), '2026-11-09');
  assert.equal(vencimiento(PRESTAMO, 11), '2027-01-18');
  assert.throws(() => vencimiento(PRESTAMO, 0), RangeError);
});

test('cuotasVencidas: el día del vencimiento ya cuenta; antes de la primera son 0; no pasa del total', () => {
  assert.equal(cuotasVencidas(PRESTAMO, '2026-11-08'), 0);
  assert.equal(cuotasVencidas(PRESTAMO, '2026-11-09'), 1);
  assert.equal(cuotasVencidas(PRESTAMO, '2026-12-06'), 4);
  assert.equal(cuotasVencidas(PRESTAMO, '2026-12-07'), 5);
  assert.equal(cuotasVencidas(PRESTAMO, CORTE), 5);
  assert.equal(cuotasVencidas(PRESTAMO, '2030-01-01'), 11);
  assert.equal(cuotasVencidas(PRESTAMO, '2026-10-01'), 0); // corte anterior al inicio
});

test('proximoPago: el primer vencimiento posterior al corte; null cuando ya no quedan cuotas', () => {
  assert.equal(proximoPago(PRESTAMO, '2026-11-08'), '2026-11-09');
  assert.equal(proximoPago(PRESTAMO, '2026-12-07'), '2026-12-14'); // si vence el día del corte, la próxima es la siguiente
  assert.equal(proximoPago(PRESTAMO, CORTE), '2026-12-14');
  assert.equal(proximoPago(PRESTAMO, '2027-01-17'), '2027-01-18');
  assert.equal(proximoPago(PRESTAMO, '2027-01-18'), null);
});

test('al día: 5 cuotas vencidas y 5 pagadas', () => {
  const r = resumirPrestamo(PRESTAMO, aTiempo(5), CORTE);
  assert.deepEqual(r, {
    montoOtorgado: 900_000, totalAPagar: 1_050_000, cuotaSemanal: 100_000, fechaOtorgado: '2026-11-02',
    pagado: 500_000, saldo: 550_000, cuotasTotales: 11, cuotasPagadas: 5, cuotasAtrasadas: 0,
    proximoPago: '2026-12-14', saldado: false, fechaSaldo: '2027-01-18',
  });
});

test('atrasado: cada cuota que falta corre la fecha de saldo 7 días', () => {
  const r = resumirPrestamo(PRESTAMO, aTiempo(3), CORTE);
  assert.equal(r.cuotasPagadas, 3);
  assert.equal(r.cuotasAtrasadas, 2);
  assert.equal(r.saldo, 750_000);
  assert.equal(r.fechaSaldo, '2027-02-01'); // 2027-01-18 + 14 días
});

test('un pago parcial no completa una cuota: 4,5 cuotas pagadas son 4 y queda 1 atrasada', () => {
  const r = resumirPrestamo(PRESTAMO, [...aTiempo(4), pago('2026-12-08', 50_000)], CORTE);
  assert.equal(r.pagado, 450_000);
  assert.equal(r.cuotasPagadas, 4);
  assert.equal(r.cuotasAtrasadas, 1);
});

test('adelantado: pagar de más no da atraso negativo', () => {
  const adelantados = Array.from({ length: 7 }, () => pago('2026-11-09')); // 7 cuotas pagadas con solo 5 vencidas
  const r = resumirPrestamo(PRESTAMO, adelantados, CORTE);
  assert.equal(r.cuotasAtrasadas, 0);
  assert.equal(r.cuotasPagadas, 7);
});

test('saldado: saldo 0, sin próximo pago y la fecha de saldo es la del pago que lo cerró', () => {
  const pagos = [...aTiempo(10), pago('2027-01-18', 50_000)];
  const r = resumirPrestamo(PRESTAMO, pagos, '2027-02-01');
  assert.equal(r.saldado, true);
  assert.equal(r.saldo, 0);
  assert.equal(r.cuotasPagadas, 11);
  assert.equal(r.cuotasAtrasadas, 0);
  assert.equal(r.proximoPago, null);
  assert.equal(r.fechaSaldo, '2027-01-18');
});

test('los pagos posteriores al corte no cuentan y el orden de entrada no importa', () => {
  const desordenados = [...aTiempo(5)].reverse();
  const r = resumirPrestamo(PRESTAMO, [...desordenados, pago('2026-12-14')], CORTE);
  assert.equal(r.pagado, 500_000);
  assert.equal(r.cuotasPagadas, 5);
});

test('pagar de más que el total deja el saldo en 0, nunca negativo', () => {
  const r = resumirPrestamo(PRESTAMO, [pago('2026-11-09', 2_000_000)], CORTE);
  assert.equal(r.saldo, 0);
  assert.equal(r.saldado, true);
  assert.equal(r.fechaSaldo, '2026-11-09');
});

test('resumirPrestamo no muta la lista de pagos', () => {
  const pagos = [...aTiempo(3)].reverse();
  const copia = structuredClone(pagos);
  resumirPrestamo(PRESTAMO, pagos, CORTE);
  assert.deepEqual(pagos, copia);
});

test('montoDeCuota: la cuota semanal, y la última es por el resto', () => {
  assert.equal(montoDeCuota(PRESTAMO, 1), 100_000);
  assert.equal(montoDeCuota(PRESTAMO, 10), 100_000);
  assert.equal(montoDeCuota(PRESTAMO, 11), 50_000);
  assert.equal(montoDeCuota(PRESTAMO, 12), 0); // ya no hay cuota
  assert.throws(() => montoDeCuota(PRESTAMO, 0), RangeError);
});

test('cobradoEnMes: suma los pagos del mes del corte, hasta el corte', () => {
  const pagos = [pago('2026-11-30', 7), pago('2026-12-01', 100_000), pago('2026-12-13', 50_000), pago('2026-12-14', 9_999), pago('2027-12-05', 5)];
  assert.equal(cobradoEnMes(pagos, CORTE), 150_000); // noviembre, el día siguiente al corte y otro año quedan fuera
  assert.equal(cobradoEnMes([], CORTE), 0);
});
