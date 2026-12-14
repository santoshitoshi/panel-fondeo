import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearProviders } from '../providers/index.ts';
import type { Canal, MedioPago, Venta } from '../domain/types.ts';
import { sumarDias } from '../domain/fechas.ts';
import { serieDiaria, variacionVentas, ventasPorPeriodo } from './metricas.ts';

const CORTE = '2026-12-13';
let seq = 0;
const v = (fecha: string, monto: number, canal: Canal = 'caja', medio: MedioPago = 'efectivo'): Venta => ({
  id: `t${seq++}`, clienteId: 'x', fecha, monto, canal, medio,
});
const hace = (dias: number) => sumarDias(CORTE, -dias);

// ---------- U3: ventas por período, variación, serie diaria ----------

test('ventasPorPeriodo: respeta los bordes de 7, 30 y 90 días (corte inclusive)', () => {
  const ventas = [
    v(CORTE, 1), v(hace(6), 10), // dentro de 7
    v(hace(7), 100), v(hace(29), 1000), // dentro de 30, fuera de 7
    v(hace(30), 10_000), v(hace(89), 100_000), // dentro de 90, fuera de 30
    v(hace(90), 1_000_000), // fuera de todo
    v(sumarDias(CORTE, 1), 5_000_000), // posterior al corte: se ignora
  ];
  assert.deepEqual(ventasPorPeriodo(ventas, CORTE), { d7: 11, d30: 1111, d90: 111_111 });
});

test('variacionVentas: últimos 30 días contra los 30 previos', () => {
  const ventas = [v(hace(0), 6000), v(hace(30), 10_000)];
  assert.equal(variacionVentas(ventas, CORTE), -0.4);
  const sube = [v(hace(5), 15_000), v(hace(40), 10_000)];
  assert.equal(variacionVentas(sube, CORTE), 0.5);
});

test('variacionVentas: sin ventas previas no hay base de comparación (null)', () => {
  assert.equal(variacionVentas([v(hace(3), 5000)], CORTE), null);
});

test('serieDiaria: un punto por día, ordenado, con ceros y separado por canal', () => {
  const ventas = [
    v(hace(89), 300, 'caja'), v(hace(89), 50, 'web', 'online'),
    v(hace(10), 700, 'caja'), v(hace(10), 20, 'caja', 'tarjeta'),
    v(CORTE, 90, 'web', 'online'),
    v(hace(90), 999), // fuera de la ventana
  ];
  const serie = serieDiaria(ventas, CORTE, 90);
  assert.equal(serie.length, 90);
  assert.equal(serie[0]!.fecha, hace(89));
  assert.equal(serie[89]!.fecha, CORTE);
  assert.deepEqual(serie[0], { fecha: hace(89), caja: 300, web: 50 });
  assert.deepEqual(serie[79], { fecha: hace(10), caja: 720, web: 0 });
  assert.deepEqual(serie[50], { fecha: hace(39), caja: 0, web: 0 });
  assert.deepEqual(serie[89], { fecha: CORTE, caja: 0, web: 90 });
});

test('mock: la caída de c-salon se ve en la variación y los sanos no caen', async () => {
  const p = crearProviders('mock');
  const corte = p.fechaCorte();
  const variacion = async (id: string) =>
    variacionVentas(await p.ventas.ventas(id, { desde: sumarDias(corte, -89), hasta: corte }), corte);
  const salon = await variacion('c-salon');
  assert.ok(salon !== null && salon < -0.1, `salon=${salon}`);
  for (const id of ['c-lavadero', 'c-restaurante', 'c-ganaderia']) {
    const x = await variacion(id);
    assert.ok(x !== null && x > -0.1 && x < 0.1, `${id}=${x}`);
  }
});
