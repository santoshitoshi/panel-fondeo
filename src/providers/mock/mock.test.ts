// Prueba que los mocks cumplen el contrato y contienen los escenarios documentados.
// Corre sin dependencias:  node --test --experimental-strip-types src/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { providersMock } from './index.ts';
import { FECHA_FIN } from './datos.ts';
import { sumarDias } from '../../domain/fechas.ts';

const ultimos = (dias: number) => ({ desde: sumarDias(FECHA_FIN, -(dias - 1)), hasta: FECHA_FIN });
const total = (xs: { monto: number }[]) => xs.reduce((s, x) => s + x.monto, 0);

test('hay 4 clientes y todos los montos son centavos enteros', async () => {
  const clientes = await providersMock.clientes.listar();
  assert.equal(clientes.length, 4);
  for (const c of clientes) {
    const ventas = await providersMock.ventas.ventas(c.id, ultimos(120));
    assert.ok(ventas.length > 0);
    assert.ok(ventas.every((v) => Number.isInteger(v.monto) && v.monto > 0));
  }
});

test('los datos son determinísticos', async () => {
  const a = await providersMock.ventas.ventas('c-lavadero', ultimos(30));
  const b = await providersMock.ventas.ventas('c-lavadero', ultimos(30));
  assert.deepEqual(a, b);
});

test('escenario: c-salon cae fuerte en los últimos 14 días', async () => {
  const reciente = total(await providersMock.ventas.ventas('c-salon', ultimos(14)));
  const previo = total(await providersMock.ventas.ventas('c-salon', { desde: sumarDias(FECHA_FIN, -69), hasta: sumarDias(FECHA_FIN, -14) })) / 4;
  assert.ok(reciente < previo * 0.75, `reciente=${reciente} previo14d=${previo}`);
});

test('escenario: c-restaurante deposita menos efectivo del que vende', async () => {
  const rango = { desde: sumarDias(FECHA_FIN, -27), hasta: sumarDias(FECHA_FIN, -7) };
  const efectivo = total((await providersMock.ventas.ventas('c-restaurante', rango)).filter((v) => v.medio === 'efectivo'));
  const deps = total((await providersMock.banco.depositos('c-restaurante', { desde: sumarDias(FECHA_FIN, -20), hasta: FECHA_FIN })).filter((d) => d.origen === 'efectivo'));
  assert.ok(deps < efectivo * 0.85, `efectivo=${efectivo} depositado=${deps}`);
});
