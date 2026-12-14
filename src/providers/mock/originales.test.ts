// Red de seguridad (D27): los 4 clientes originales y sus escenarios no pueden cambiar cuando se
// agregan comercios o campos al mock. Los números se midieron antes de tocar el generador; si este
// test falla, el generador cambió los datos de los originales y los escenarios de PLAN dejan de valer.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { providersMock } from './index.ts';

const RANGO = { desde: '2026-08-16', hasta: '2026-12-13' };
const suma = (xs: readonly { monto: number }[]) => xs.reduce((s, x) => s + x.monto, 0);

const ORIGINALES = [
  { id: 'c-lavadero', ventas: 690, montoVentas: 8_281_848, depositos: 134, montoDepositos: 7_902_701 },
  { id: 'c-salon', ventas: 574, montoVentas: 5_514_467, depositos: 118, montoDepositos: 5_321_895 },
  { id: 'c-restaurante', ventas: 604, montoVentas: 18_750_808, depositos: 131, montoDepositos: 17_468_975 },
  { id: 'c-ganaderia', ventas: 663, montoVentas: 9_533_800, depositos: 135, montoDepositos: 9_205_428 },
];

for (const o of ORIGINALES) {
  test(`${o.id}: la cantidad y los montos de ventas y depósitos son los de siempre`, async () => {
    const ventas = await providersMock.ventas.ventas(o.id, RANGO);
    const depositos = await providersMock.banco.depositos(o.id, RANGO);
    assert.deepEqual(
      { ventas: ventas.length, montoVentas: suma(ventas), depositos: depositos.length, montoDepositos: suma(depositos) },
      { ventas: o.ventas, montoVentas: o.montoVentas, depositos: o.depositos, montoDepositos: o.montoDepositos },
    );
  });
}
