import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearProviders } from '../providers/index.ts';
import type { Cliente, Deposito, MedioPago, Pago, Venta } from '../domain/types.ts';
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
  id: 'x', nombre: 'X', rubro: 'lavadero', prestamo: { montoOtorgado: 0, totalAPagar: cuotaSemanal * 20, cuotaSemanal, fechaInicio: '2026-06-01' }, // con saldo: sin pagos, sigue debiendo
});
const de = <T extends Alerta['tipo']>(alertas: Alerta[], tipo: T) =>
  alertas.filter((a): a is Extract<Alerta, { tipo: T }> => a.tipo === tipo);

// ---------- Caída de ventas ----------
// Últimos 14 días: corte-13 a corte. Período anterior de 56 días: corte-69 a corte-14, promedio de 14 días = total / 4.

const conPrevio40k = (recientes: number) => [v(hace(20), 10_000), v(hace(21), 10_000), v(hace(22), 10_000), v(hace(23), 10_000), v(hace(2), recientes)];

test('caída de ventas: bajo 75% del promedio previo es Riesgo, con evidencia en centavos', () => {
  const alertas = de(evaluarAlertas(cliente(1), conPrevio40k(7_499), [], RANGO, []), 'caida_ventas');
  assert.equal(alertas.length, 1);
  assert.equal(alertas[0]!.severidad, 'riesgo');
  assert.equal(alertas[0]!.evidencia.ultimos14d, 7_499);
  assert.equal(alertas[0]!.evidencia.promedioPrevio14d, 10_000);
  assert.ok(Math.abs(alertas[0]!.evidencia.variacion - -0.2501) < 1e-9);
});

test('caída de ventas: exactamente 75% no alerta', () => {
  assert.equal(de(evaluarAlertas(cliente(1), conPrevio40k(7_500), [], RANGO, []), 'caida_ventas').length, 0);
});

test('caída de ventas: sin base previa (sin ventas, o datos que no alcanzan 70 días) no alerta', () => {
  assert.equal(de(evaluarAlertas(cliente(1), [v(hace(2), 1)], [], RANGO, []), 'caida_ventas').length, 0);
  const corto = { desde: hace(40), hasta: CORTE };
  assert.equal(de(evaluarAlertas(cliente(1), conPrevio40k(1), [], corto, []), 'caida_ventas').length, 0);
});

// ---------- Cobertura baja ----------
// Cobertura = ventas de 28 días / 4 / cuota. Con cuota 1000: 12.000 en 28 días = 3x, 6.000 = 1,5x.

const cobertura = (ventas28d: number) => de(evaluarAlertas(cliente(1000), [v(hace(1), ventas28d)], [], RANGO, []), 'cobertura_baja');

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

test('cobertura: con saldo cero no alerta, aunque las ventas no cubran la cuota (D35)', () => {
  const saldado = { montoOtorgado: 100_000, totalAPagar: 115_000, cuotaSemanal: 1000, fechaInicio: '2026-06-01' };
  const pagos: Pago[] = [{ id: 'p', clienteId: 'x', fecha: '2026-09-01', monto: 115_000 }];
  const ventasBajas = [v(hace(1), 100)]; // 0,025x: sin el saldo cero sería Riesgo
  assert.equal(de(evaluarAlertas({ ...cliente(1000), prestamo: saldado }, ventasBajas, [], RANGO, pagos), 'cobertura_baja').length, 0);
  assert.equal(de(evaluarAlertas({ ...cliente(1000), prestamo: saldado }, ventasBajas, [], RANGO, []), 'cobertura_baja').length, 1);
});

// ---------- Conciliación ----------

test('conciliación: una semana con faltante > 5% genera una alerta de Riesgo con la semana como evidencia', () => {
  const ventas = [v('2026-12-01', 10_000, 'efectivo')];
  const alertas = de(evaluarAlertas(cliente(1), ventas, [dep('2026-12-07', 7_500, 'efectivo')], RANGO, []), 'conciliacion');
  assert.equal(alertas.length, 1);
  assert.equal(alertas[0]!.severidad, 'riesgo');
  assert.deepEqual(alertas[0]!.evidencia.semanas.map((s) => s.lunes), ['2026-11-30']);
  assert.equal(alertas[0]!.evidencia.semanas[0]!.efectivo.marcada, true);
});

test('conciliación: depósito completo no alerta', () => {
  const ventas = [v('2026-12-01', 10_000, 'efectivo')];
  assert.equal(de(evaluarAlertas(cliente(1), ventas, [dep('2026-12-07', 10_000, 'efectivo')], RANGO, []), 'conciliacion').length, 0);
});

test('conciliación: solo cuentan las últimas 4 semanas cerradas', () => {
  // Faltante en la semana del 11-02, que ya quedó fuera de la ventana de 4 semanas (11-09 a 11-30).
  const ventas = [v('2026-11-03', 10_000, 'efectivo')];
  assert.equal(de(evaluarAlertas(cliente(1), ventas, [dep('2026-11-09', 1_000, 'efectivo')], RANGO, []), 'conciliacion').length, 0);
});

// ---------- Escenarios de PLAN sobre el mock ----------

async function alertasMock(id: string) {
  const p = crearProviders('mock');
  const hasta = p.fechaCorte();
  const rango = { desde: sumarDias(hasta, -119), hasta };
  const c = await p.clientes.obtener(id);
  assert.ok(c);
  const [ventas, depositos, pagos] = await Promise.all([
    p.ventas.ventas(id, rango), p.banco.depositos(id, rango), p.pagos.pagos(id, { desde: c.prestamo.fechaInicio, hasta }),
  ]);
  return evaluarAlertas(c, ventas, depositos, rango, pagos);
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

// ---------- Pagos atrasados (D30) ----------
// Préstamo de 11 cuotas de $1.000 desde el 2026-11-02: al corte vencieron 5.

const conPrestamo = (prestamo: Cliente['prestamo']): Cliente => ({ ...cliente(1), prestamo });
const PRESTAMO = { montoOtorgado: 900_000, totalAPagar: 1_050_000, cuotaSemanal: 100_000, fechaInicio: '2026-11-02' };
const pagosAlDia = (n: number): Pago[] =>
  Array.from({ length: n }, (_, i) => ({ id: `p${i}`, clienteId: 'x', fecha: sumarDias(PRESTAMO.fechaInicio, 7 * (i + 1)), monto: 100_000 }));
const atrasos = (pagos: Pago[], prestamo = PRESTAMO) => de(evaluarAlertas(conPrestamo(prestamo), [], [], RANGO, pagos), 'pagos_atrasados');

test('pagos atrasados: al día no alerta', () => {
  assert.deepEqual(atrasos(pagosAlDia(5)), []);
});

test('pagos atrasados: 1 cuota atrasada es Atención, con la evidencia en centavos', () => {
  const [a] = atrasos(pagosAlDia(4));
  assert.equal(a!.severidad, 'atencion');
  assert.deepEqual(a!.evidencia, { cuotasAtrasadas: 1, cuotaSemanal: 100_000, montoAtrasado: 100_000 });
});

test('pagos atrasados: 2 o más cuotas atrasadas son Riesgo', () => {
  assert.equal(atrasos(pagosAlDia(3))[0]!.severidad, 'riesgo');
  const [sinPagar] = atrasos([]);
  assert.equal(sinPagar!.severidad, 'riesgo');
  assert.equal(sinPagar!.evidencia.cuotasAtrasadas, 5);
  assert.equal(sinPagar!.evidencia.montoAtrasado, 500_000);
});

test('pagos atrasados: lo atrasado nunca supera el saldo (la última cuota es por el resto)', () => {
  const corto = { montoOtorgado: 200_000, totalAPagar: 250_000, cuotaSemanal: 100_000, fechaInicio: '2026-11-02' }; // 100.000 + 100.000 + 50.000
  const [a] = atrasos([], corto);
  assert.equal(a!.evidencia.cuotasAtrasadas, 3);
  assert.equal(a!.evidencia.montoAtrasado, 250_000);
});

test('pagos atrasados: un préstamo saldado no alerta', () => {
  const saldado = [...pagosAlDia(10), { id: 'u', clienteId: 'x', fecha: '2027-01-18', monto: 50_000 }];
  assert.deepEqual(atrasos(saldado), []);
});

test('el orden de las alertas es caída, cobertura, conciliación, pagos atrasados', () => {
  const alertas = evaluarAlertas(conPrestamo(PRESTAMO), conPrevio40k(7_499), [], RANGO, []);
  assert.deepEqual(alertas.map((a) => a.tipo), ['caida_ventas', 'cobertura_baja', 'conciliacion', 'pagos_atrasados']);
});

test('mock D28: lavadero-3 tiene 1 cuota atrasada (Atención) y lavadero-4 tiene 2 (Riesgo)', async () => {
  assert.deepEqual((await alertasMock('c-lavadero-3')).map((a) => [a.tipo, a.severidad]), [['pagos_atrasados', 'atencion']]);
  assert.deepEqual((await alertasMock('c-lavadero-4')).map((a) => [a.tipo, a.severidad]), [['pagos_atrasados', 'riesgo']]);
});

test('mock D28: los 4 originales no tienen pagos atrasados', async () => {
  for (const id of ['c-lavadero', 'c-salon', 'c-restaurante', 'c-ganaderia']) {
    assert.deepEqual(de(await alertasMock(id), 'pagos_atrasados'), [], id);
  }
});

test('mock D28: cada comercio nuevo dispara exactamente la alerta para la que fue diseñado', async () => {
  const esperado: Record<string, [string, string][]> = {
    'c-ganaderia-2': [], 'c-ganaderia-3': [['cobertura_baja', 'atencion']], 'c-ganaderia-4': [['caida_ventas', 'riesgo']],
    'c-lavadero-2': [], 'c-lavadero-3': [['pagos_atrasados', 'atencion']], 'c-lavadero-4': [['pagos_atrasados', 'riesgo']],
    'c-restaurante-2': [], 'c-restaurante-3': [['cobertura_baja', 'riesgo']], 'c-restaurante-4': [],
    'c-salon-2': [], 'c-salon-3': [['cobertura_baja', 'atencion']], 'c-salon-4': [],
  };
  for (const [id, alertas] of Object.entries(esperado)) {
    assert.deepEqual((await alertasMock(id)).map((a) => [a.tipo, a.severidad]), alertas, id);
  }
});
