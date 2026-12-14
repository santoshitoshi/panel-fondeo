import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearProviders } from '../providers/index.ts';
import type { Cliente, Deposito, MedioPago, Venta } from '../domain/types.ts';
import { sumarDias } from '../domain/fechas.ts';
import { evaluarAlertas, type Alerta } from './alertas.ts';

const CORTE = '2026-12-13';
const RANGO = { desde: '2026-08-16', hasta: CORTE };
const hace = (dias: number) => sumarDias(CORTE, -dias);
let seq = 0;
const v = (fecha: string, monto: number, medio: MedioPago = 'efectivo'): Venta => ({
  id: `v${seq++}`, clienteId: 'x', fecha, monto, canal: medio === 'online' ? 'web' : 'caja', medio, producto: 'x',
});
const dep = (fecha: string, monto: number, origen: Deposito['origen']): Deposito => ({
  id: `d${seq++}`, clienteId: 'x', fecha, monto, origen,
});
const cliente = (cuotaSemanal: number): Cliente => ({
  id: 'x', nombre: 'X', rubro: 'lavadero', prestamo: { montoOtorgado: 0, totalAPagar: 0, cuotaSemanal, fechaInicio: '2026-06-01' },
});
const de = <T extends Alerta['tipo']>(alertas: Alerta[], tipo: T) =>
  alertas.filter((a): a is Extract<Alerta, { tipo: T }> => a.tipo === tipo);

// ---------- Caída de ventas ----------
// Últimos 14 días: corte-13 a corte. Período anterior de 56 días: corte-69 a corte-14, promedio de 14 días = total / 4.

const conPrevio40k = (recientes: number) => [v(hace(20), 10_000), v(hace(21), 10_000), v(hace(22), 10_000), v(hace(23), 10_000), v(hace(2), recientes)];

test('caída de ventas: bajo 75% del promedio previo es Riesgo, con evidencia en centavos', () => {
  const alertas = de(evaluarAlertas(cliente(1), conPrevio40k(7_499), [], RANGO), 'caida_ventas');
  assert.equal(alertas.length, 1);
  assert.equal(alertas[0]!.severidad, 'riesgo');
  assert.equal(alertas[0]!.evidencia.ultimos14d, 7_499);
  assert.equal(alertas[0]!.evidencia.promedioPrevio14d, 10_000);
  assert.ok(Math.abs(alertas[0]!.evidencia.variacion - -0.2501) < 1e-9);
});

test('caída de ventas: exactamente 75% no alerta', () => {
  assert.equal(de(evaluarAlertas(cliente(1), conPrevio40k(7_500), [], RANGO), 'caida_ventas').length, 0);
});

test('caída de ventas: sin base previa (sin ventas, o datos que no alcanzan 70 días) no alerta', () => {
  assert.equal(de(evaluarAlertas(cliente(1), [v(hace(2), 1)], [], RANGO), 'caida_ventas').length, 0);
  const corto = { desde: hace(40), hasta: CORTE };
  assert.equal(de(evaluarAlertas(cliente(1), conPrevio40k(1), [], corto), 'caida_ventas').length, 0);
});

// ---------- Cobertura baja ----------
// Cobertura = ventas de 28 días / 4 / cuota. Con cuota 1000: 12.000 en 28 días = 3x, 6.000 = 1,5x.

const cobertura = (ventas28d: number) => de(evaluarAlertas(cliente(1000), [v(hace(1), ventas28d)], [], RANGO), 'cobertura_baja');

test('cobertura: 3x exacto no alerta, justo debajo es Atención', () => {
  assert.equal(cobertura(12_000).length, 0);
  const [a] = cobertura(11_996); // 2,999x
  assert.equal(a!.severidad, 'atencion');
  assert.equal(a!.evidencia.cuotaSemanal, 1000);
  assert.equal(a!.evidencia.ventasSemanales, 2_999);
  assert.ok(Math.abs(a!.evidencia.cobertura - 2.999) < 1e-9);
});

test('cobertura: 1,5x exacto es Atención, justo debajo es Riesgo', () => {
  assert.equal(cobertura(6_000)[0]!.severidad, 'atencion');
  assert.equal(cobertura(5_996)[0]!.severidad, 'riesgo');
});

// ---------- Conciliación ----------

test('conciliación: una semana con faltante > 5% genera una alerta de Riesgo con la semana como evidencia', () => {
  const ventas = [v('2026-12-01', 10_000, 'efectivo')];
  const alertas = de(evaluarAlertas(cliente(1), ventas, [dep('2026-12-07', 7_500, 'efectivo')], RANGO), 'conciliacion');
  assert.equal(alertas.length, 1);
  assert.equal(alertas[0]!.severidad, 'riesgo');
  assert.deepEqual(alertas[0]!.evidencia.semanas.map((s) => s.lunes), ['2026-11-30']);
  assert.equal(alertas[0]!.evidencia.semanas[0]!.efectivo.marcada, true);
});

test('conciliación: depósito completo no alerta', () => {
  const ventas = [v('2026-12-01', 10_000, 'efectivo')];
  assert.equal(de(evaluarAlertas(cliente(1), ventas, [dep('2026-12-07', 10_000, 'efectivo')], RANGO), 'conciliacion').length, 0);
});

test('conciliación: solo cuentan las últimas 4 semanas cerradas', () => {
  // Faltante en la semana del 11-02, que ya quedó fuera de la ventana de 4 semanas (11-09 a 11-30).
  const ventas = [v('2026-11-03', 10_000, 'efectivo')];
  assert.equal(de(evaluarAlertas(cliente(1), ventas, [dep('2026-11-09', 1_000, 'efectivo')], RANGO), 'conciliacion').length, 0);
});

// ---------- Escenarios de PLAN sobre el mock ----------

async function alertasMock(id: string) {
  const p = crearProviders('mock');
  const hasta = p.fechaCorte();
  const rango = { desde: sumarDias(hasta, -119), hasta };
  const c = await p.clientes.obtener(id);
  assert.ok(c);
  const [ventas, depositos] = await Promise.all([p.ventas.ventas(id, rango), p.banco.depositos(id, rango)]);
  return evaluarAlertas(c, ventas, depositos, rango);
}

test('PLAN: c-salon tiene alerta de caída de ventas en Riesgo y ninguna otra', async () => {
  const alertas = await alertasMock('c-salon');
  assert.deepEqual(alertas.map((a) => [a.tipo, a.severidad]), [['caida_ventas', 'riesgo']]);
  const [caida] = de(alertas, 'caida_ventas');
  // Cae ~40% (PLAN); el ruido diario lo deja entre 30% y 50%.
  assert.ok(caida!.evidencia.variacion < -0.3 && caida!.evidencia.variacion > -0.5, `variacion=${caida!.evidencia.variacion}`);
});

test('PLAN: c-restaurante tiene diferencia de conciliación en efectivo y ninguna otra alerta', async () => {
  const alertas = await alertasMock('c-restaurante');
  assert.deepEqual(alertas.map((a) => [a.tipo, a.severidad]), [['conciliacion', 'riesgo']]);
  const [conc] = de(alertas, 'conciliacion');
  assert.deepEqual(conc!.evidencia.semanas.map((s) => s.lunes), ['2026-11-16', '2026-11-23', '2026-11-30']);
  assert.ok(conc!.evidencia.semanas.every((s) => s.efectivo.marcada));
});

test('PLAN: c-lavadero y c-ganaderia están sanos y no tienen alertas', async () => {
  assert.deepEqual(await alertasMock('c-lavadero'), []);
  assert.deepEqual(await alertasMock('c-ganaderia'), []);
});
