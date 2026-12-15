import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Cliente, Pago } from '../domain/types.ts';
import type { CobranzaCliente, SemanaCobranza } from './cobranza.ts';
import { HORIZONTES_CARTERA, proyectarCobranza } from './proyeccionCartera.ts';

// $10.000 en 10 cuotas de $1.000 los lunes desde 2026-11-02 (vencen 11-09 ... 2027-01-11).
const cliente: Cliente = {
  id: 'c1', nombre: 'Uno', rubro: 'restaurante',
  prestamo: { montoOtorgado: 800_000, totalAPagar: 1_000_000, cuotaSemanal: 100_000, fechaInicio: '2026-11-02' },
};
let n = 0;
const pago = (fecha: string, monto = 100_000): Pago => ({ id: `p${n++}`, clienteId: 'c1', fecha, monto });
const datos = (pagos: Pago[]): CobranzaCliente[] => [{ cliente, pagos }];

/** Semanas de la más vieja a la más nueva, cada una con esperado $1.000 y el cobrado que se pida. */
const semanas = (cobrados: number[]): SemanaCobranza[] =>
  cobrados.map((c, i) => ({ inicio: `2026-10-${String(i + 1).padStart(2, '0')}`, fin: `2026-10-${String(i + 7).padStart(2, '0')}`, esperado: 100_000, cobrado: c, saldoAlCierre: 0 }));

test('los horizontes de la cartera son 30, 60 y 90 días', () => {
  assert.deepEqual(HORIZONTES_CARTERA, [30, 60, 90]);
});

test('proyectarCobranza: lo que vence en el horizonte más lo atrasado, sin pasar del saldo', () => {
  // Pagó las 5 cuotas vencidas (hasta el 12-07): faltan 5, que vencen el 12-14, 12-21, 12-28, 01-04 y 01-11.
  const pagos = ['2026-11-09', '2026-11-16', '2026-11-23', '2026-11-30', '2026-12-07'].map((f) => pago(f));
  const todas = semanas([100_000, 100_000, 100_000, 100_000]);
  const a30 = proyectarCobranza(datos(pagos), todas, '2026-12-13', 30)!;
  assert.equal(a30.esperado, 500_000); // 30 días: hasta el 01-12, vencen todas
  const a7 = proyectarCobranza(datos(pagos), todas, '2026-12-13', 7)!;
  assert.equal(a7.esperado, 100_000); // solo la del 12-14
  assert.equal(proyectarCobranza(datos(pagos), todas, '2026-12-13', 90)!.esperado, 500_000); // el saldo es el tope
  assert.equal(a30.hasta, '2027-01-12');
});

test('proyectarCobranza: las cuotas atrasadas cuentan como lo que hay que cobrar', () => {
  // No pagó nada: las 5 vencidas ya están atrasadas y se suman a las que vencen.
  const p = proyectarCobranza(datos([]), semanas([0, 0, 0, 0]), '2026-12-13', 7)!;
  assert.equal(p.esperado, 600_000); // 5 atrasadas + la del 12-14
});

test('proyectarCobranza: central pondera 4-3-2-1 las últimas 4 semanas; la banda va de la peor a la mejor de las últimas 8', () => {
  // Cobrado por semana de la más vieja a la más nueva: 100, 100, 100, 100, 50, 60, 70, 80 (esperado 100).
  const s = semanas([100_000, 100_000, 100_000, 100_000, 50_000, 60_000, 70_000, 80_000]);
  const p = proyectarCobranza(datos([]), s, '2026-12-13', 30)!;
  assert.equal(p.esperado, 1_000_000); // sin pagos: las 10 cuotas ya vencen dentro de 30 días
  assert.equal(Math.round(p.tasa.central * 1000), 700); // (4×.8 + 3×.7 + 2×.6 + 1×.5) / 10
  assert.equal(p.tasa.bajo, 0.5);
  assert.equal(p.tasa.alto, 1);
  assert.deepEqual(p.cobranza, { central: 700_000, bajo: 500_000, alto: 1_000_000 });
});

test('proyectarCobranza: la banda nunca pasa de lo esperado aunque una semana haya cobrado de más', () => {
  const s = semanas([100_000, 100_000, 100_000, 100_000, 250_000, 250_000, 250_000, 250_000]);
  const p = proyectarCobranza(datos([]), s, '2026-12-13', 30)!;
  assert.equal(p.tasa.alto, 1);
  assert.equal(p.tasa.central, 1);
  assert.ok(p.cobranza.alto <= p.esperado);
});

test('proyectarCobranza: las semanas sin cuotas por vencer no cuentan; sin ninguna con cuotas no hay proyección', () => {
  const sinCuotas = semanas([0, 0, 0, 0]).map((x) => ({ ...x, esperado: 0 }));
  assert.equal(proyectarCobranza(datos([]), sinCuotas, '2026-12-13', 30), null);
  const mezcla = [...sinCuotas, ...semanas([50_000])];
  assert.equal(proyectarCobranza(datos([]), mezcla, '2026-12-13', 30)!.tasa.central, 0.5);
});

test('proyectarCobranza: un préstamo saldado no suma nada por cobrar', () => {
  const pagos = Array.from({ length: 10 }, (_, i) => pago(`2026-11-${String(9 + i).padStart(2, '0')}`));
  const p = proyectarCobranza(datos(pagos), semanas([100_000, 100_000, 100_000, 100_000]), '2026-12-13', 30)!;
  assert.equal(p.esperado, 0);
  assert.deepEqual(p.cobranza, { central: 0, bajo: 0, alto: 0 });
});

test('proyectarCobranza: horizonte inválido lanza', () => {
  assert.throws(() => proyectarCobranza(datos([]), semanas([0]), '2026-12-13', 0), RangeError);
});
