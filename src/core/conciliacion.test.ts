import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearProviders } from '../providers/index.ts';
import type { Canal, Deposito, MedioPago, TransferenciaCripto, Venta } from '../domain/types.ts';
import { sumarDias } from '../domain/fechas.ts';
import { conciliar, hayDiferencia, semanaMarcada, usaCripto, type SemanaConciliada } from './conciliacion.ts';

let seq = 0;
const v = (fecha: string, monto: number, medio: MedioPago = 'efectivo'): Venta => {
  const canal: Canal = medio === 'online' ? 'web' : 'caja';
  return { id: `v${seq++}`, clienteId: 'x', fecha, monto, canal, medio, producto: 'x' };
};
const dep = (fecha: string, monto: number, origen: Deposito['origen']): Deposito => ({
  id: `d${seq++}`, clienteId: 'x', fecha, monto, origen,
});

// Semana de prueba: lunes 2026-11-30 a domingo 2026-12-06. Su efectivo se deposita el lunes 2026-12-07.
const RANGO = { desde: '2026-08-16', hasta: '2026-12-13' };

// ---------- Casos armados a mano ----------

test('una semana cerrada: esperado, depositado y diferencia por origen y en total', () => {
  const ventas = [v('2026-12-01', 10_000, 'efectivo'), v('2026-12-02', 20_000, 'tarjeta'), v('2026-12-03', 10_000, 'online')];
  const depositos = [
    dep('2026-12-07', 7_500, 'efectivo'),
    dep('2026-12-03', 19_400, 'liquidacion_tarjetas'), // tarjetas del 12-02, neto de 3%
    dep('2026-12-04', 9_700, 'liquidacion_tarjetas'), // online del 12-03, neto de 3%
  ];
  const { semanas } = conciliar(ventas, depositos, RANGO, 1);
  assert.equal(semanas.length, 1);
  const s = semanas[0]!;
  assert.equal(s.lunes, '2026-11-30');
  // Una sola redondeada por semana (D10): 30.000 * 0,97 = 29.100.
  assert.deepEqual(s.efectivo, { esperado: 10_000, depositado: 7_500, diferencia: 2_500, faltante: 0.25, marcada: true });
  assert.deepEqual(s.tarjetas, { esperado: 29_100, depositado: 29_100, diferencia: 0, faltante: 0, marcada: false });
  assert.equal(s.total.esperado, 39_100);
  assert.equal(s.total.depositado, 36_600);
  assert.equal(s.total.diferencia, 2_500);
  assert.equal(s.total.marcada, true); // 2.500 / 39.100 = 6,4%
});

test('el faltante se marca solo si supera 5% (exactamente 5% no)', () => {
  const ventas = [v('2026-12-01', 10_000)];
  const con = (depositado: number) => conciliar(ventas, [dep('2026-12-07', depositado, 'efectivo')], RANGO, 1).semanas[0]!.efectivo;
  assert.equal(con(9_500).faltante, 0.05);
  assert.equal(con(9_500).marcada, false);
  assert.equal(con(9_499).marcada, true);
});

test('un sobrante (se depositó de más) es diferencia negativa y no se marca', () => {
  const ef = conciliar([v('2026-12-01', 10_000)], [dep('2026-12-07', 12_000, 'efectivo')], RANGO, 1).semanas[0]!.efectivo;
  assert.equal(ef.diferencia, -2_000);
  assert.equal(ef.marcada, false);
});

test('sin esperado no hay porcentaje: faltante null y sin marca', () => {
  const s = conciliar([v('2026-12-01', 10_000)], [dep('2026-12-07', 10_000, 'efectivo')], RANGO, 1).semanas[0]!;
  assert.deepEqual(s.tarjetas, { esperado: 0, depositado: 0, diferencia: 0, faltante: null, marcada: false });
});

test('devuelve solo las últimas N semanas cerradas, de la más vieja a la más nueva', () => {
  const { semanas } = conciliar([], [], RANGO, 3);
  assert.deepEqual(semanas.map((s) => s.lunes), ['2026-11-16', '2026-11-23', '2026-11-30']);
});

test('D6: la semana que incluye el corte no es diferencia, queda como pendiente', () => {
  const ventas = [
    v('2026-12-08', 5_000, 'efectivo'), // semana abierta: su depósito es el lunes 12-14
    v('2026-12-13', 8_000, 'tarjeta'), // último día: se liquida el 12-14
    v('2026-12-12', 99_000, 'tarjeta'), // ya liquidada, no está pendiente
  ];
  const { semanas, pendiente } = conciliar(ventas, [], RANGO, 4);
  assert.ok(semanas.every((s) => s.lunes < '2026-12-07'));
  assert.deepEqual(pendiente, { efectivo: 5_000, tarjetas: 7_760 });
});

test('D7: una semana que empieza antes de los datos está incompleta y se ignora', () => {
  // Corte 2026-12-20: cerradas hasta la semana del 12-07. Los datos empiezan el miércoles 12-02,
  // así que la semana del 11-30 no tiene sus primeros días y no puede conciliarse.
  const rango = { desde: '2026-12-02', hasta: '2026-12-20' };
  const { semanas } = conciliar([], [], rango, 4);
  assert.deepEqual(semanas.map((s) => s.lunes), ['2026-12-07']);
});

// ---------- Escenarios de PLAN sobre el mock ----------

async function conciliarMock(id: string, semanas: number) {
  const p = crearProviders('mock');
  const hasta = p.fechaCorte();
  const rango = { desde: sumarDias(hasta, -119), hasta };
  const [ventas, depositos] = await Promise.all([p.ventas.ventas(id, rango), p.banco.depositos(id, rango)]);
  return conciliar(ventas, depositos, rango, semanas);
}

test('mock: c-restaurante deposita ~75% del efectivo en 3 de las últimas 4 semanas cerradas', async () => {
  const { semanas } = await conciliarMock('c-restaurante', 4);
  assert.deepEqual(semanas.map((s) => s.lunes), ['2026-11-09', '2026-11-16', '2026-11-23', '2026-11-30']);
  assert.deepEqual(semanas.map((s) => s.efectivo.marcada), [false, true, true, true]);
  assert.deepEqual(semanas.map((s) => s.total.marcada), [false, true, true, true]);
  for (const s of semanas.slice(1)) {
    assert.ok(Math.abs(s.efectivo.faltante! - 0.25) < 0.005, `faltante efectivo ${s.efectivo.faltante}`);
    assert.ok(s.total.faltante! > 0.05, `faltante total ${s.total.faltante}`);
    assert.equal(s.tarjetas.marcada, false); // el faltante es solo de efectivo
  }
});

test('mock: lavadero, salón y ganadería no tienen ninguna semana marcada (tolerancia D10)', async () => {
  for (const id of ['c-lavadero', 'c-salon', 'c-ganaderia']) {
    const { semanas } = await conciliarMock(id, 4);
    assert.equal(semanas.length, 4);
    for (const s of semanas) {
      assert.equal(s.efectivo.marcada || s.tarjetas.marcada || s.total.marcada, false, `${id} ${s.lunes}`);
      assert.ok(Math.abs(s.total.faltante!) <= 0.005, `${id} ${s.lunes} faltante=${s.total.faltante}`);
    }
  }
});

test('mock D7: pidiendo todas las semanas, la primera conciliable es el lunes 08-17 y los sanos no se marcan', async () => {
  const { semanas } = await conciliarMock('c-lavadero', 100);
  assert.equal(semanas[0]!.lunes, '2026-08-17');
  assert.equal(semanas.length, 16);
  assert.ok(semanas.every((s) => !s.total.marcada && !s.efectivo.marcada));
});

test('mock D6: el efectivo de la semana abierta de lavadero queda pendiente (185.943 centavos)', async () => {
  const { pendiente } = await conciliarMock('c-lavadero', 4);
  assert.equal(pendiente.efectivo, 185_943);
});

// ---------- Tolerancia de $1.00 (D39) ----------

test('D39: una diferencia menor a $1.00 se considera igual, aunque en porcentaje pase el 5%', () => {
  const ef = (depositado: number) => conciliar([v('2026-12-01', 1_000)], [dep('2026-12-07', depositado, 'efectivo')], RANGO, 1).semanas[0]!.efectivo;
  assert.deepEqual(ef(901), { esperado: 1_000, depositado: 901, diferencia: 0, faltante: 0, marcada: false }); // faltó 99 centavos (9,9%)
  assert.equal(ef(900).diferencia, 100); // exactamente $1.00 ya es diferencia
  assert.equal(ef(900).marcada, true);
});

test('D39: un sobrante menor a $1.00 también se considera igual', () => {
  const ef = conciliar([v('2026-12-01', 1_000)], [dep('2026-12-07', 1_099, 'efectivo')], RANGO, 1).semanas[0]!.efectivo;
  assert.equal(ef.diferencia, 0);
  const grande = conciliar([v('2026-12-01', 1_000)], [dep('2026-12-07', 1_100, 'efectivo')], RANGO, 1).semanas[0]!.efectivo;
  assert.equal(grande.diferencia, -100);
});

test('D46 semanaMarcada: marcada si el total o cualquier origen supera el umbral', () => {
  const cmp = (marcada: boolean) => ({ esperado: 1, depositado: 1, diferencia: 0, faltante: 0, marcada });
  const semana = (e: boolean, t: boolean, tot: boolean): SemanaConciliada => ({ lunes: '2026-11-30', efectivo: cmp(e), tarjetas: cmp(t), cripto: cmp(false), total: cmp(tot) });
  assert.equal(semanaMarcada(semana(false, false, false)), false);
  assert.equal(semanaMarcada(semana(true, false, false)), true);
  assert.equal(semanaMarcada(semana(false, true, false)), true);
  assert.equal(semanaMarcada(semana(false, false, true)), true);
});

test('hayDiferencia: solo cuando esperado y depositado difieren más que la tolerancia; un sobrante también cuenta', () => {
  const dif = (esperado: number, depositado: number) => conciliar([v('2026-12-01', esperado)], [dep('2026-12-07', depositado, 'efectivo')], RANGO, 1).semanas[0]!.efectivo;
  assert.equal(hayDiferencia(dif(1_000, 1_000)), false);
  assert.equal(hayDiferencia(dif(1_000, 1_099)), false); // menos de $1.00: se considera igual
  assert.equal(hayDiferencia(dif(1_000, 700)), true); // faltante
  assert.equal(hayDiferencia(dif(1_000, 1_300)), true); // sobrante
});

// ---------- Cripto (simulado): se concilia contra la billetera, no contra el banco ----------

const tr = (fecha: string, monto: number): TransferenciaCripto => ({
  id: `t${seq++}`, clienteId: 'x', fecha, monto, activo: 'USDC', hash: `0x${'ab'.repeat(32)}`,
});

test('cripto: las ventas en cripto no se esperan en el banco ni crean diferencias falsas', () => {
  const ventas = [v('2026-12-01', 10_000, 'efectivo'), v('2026-12-02', 20_000, 'tarjeta'), v('2026-12-03', 5_000, 'cripto')];
  const depositos = [dep('2026-12-07', 10_000, 'efectivo'), dep('2026-12-03', 19_400, 'liquidacion_tarjetas')];
  const s = conciliar(ventas, depositos, RANGO, 1, [tr('2026-12-03', 5_000)]).semanas[0]!;
  assert.equal(s.tarjetas.esperado, 19_400);
  assert.equal(s.total.esperado, 29_400);
  assert.equal(s.total.diferencia, 0);
  assert.equal(semanaMarcada(s), false);
});

test('cripto: concilia las ventas en cripto de la semana contra las transferencias recibidas en la billetera', () => {
  const ventas = [v('2026-12-01', 10_000, 'cripto'), v('2026-12-04', 10_000, 'cripto')];
  const s = conciliar(ventas, [], RANGO, 1, [tr('2026-12-01', 10_000), tr('2026-12-04', 7_000)]).semanas[0]!;
  assert.deepEqual(s.cripto, { esperado: 20_000, depositado: 17_000, diferencia: 3_000, faltante: 0.15, marcada: true });
  assert.equal(semanaMarcada(s), true);
  assert.equal(s.total.marcada, false); // el faltante cripto no se mezcla con el banco
});

test('cripto: transferencias de otra semana no cuentan, y sin ventas cripto no hay nada esperado', () => {
  const s = conciliar([v('2026-12-01', 10_000, 'cripto')], [], RANGO, 1, [tr('2026-12-01', 10_000), tr('2026-12-09', 99_000)]).semanas[0]!;
  assert.equal(s.cripto.diferencia, 0);
  const sin = conciliar([v('2026-12-01', 10_000)], [dep('2026-12-07', 10_000, 'efectivo')], RANGO, 1).semanas[0]!;
  assert.deepEqual(sin.cripto, { esperado: 0, depositado: 0, diferencia: 0, faltante: null, marcada: false });
});

test('usaCripto: solo si alguna semana tuvo ventas o transferencias cripto', () => {
  const con = conciliar([v('2026-12-01', 10_000, 'cripto')], [], RANGO, 1, [tr('2026-12-01', 10_000)]);
  const sin = conciliar([v('2026-12-01', 10_000)], [], RANGO, 1);
  assert.equal(usaCripto(con), true);
  assert.equal(usaCripto(sin), false);
});
