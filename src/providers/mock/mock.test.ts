// Prueba que los mocks cumplen el contrato y contienen los escenarios documentados.
// Corre sin dependencias:  node --test --experimental-strip-types src/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { providersMock } from './index.ts';
import { FECHA_FIN } from './datos.ts';
import { sumarDias } from '../../domain/fechas.ts';

const ultimos = (dias: number) => ({ desde: sumarDias(FECHA_FIN, -(dias - 1)), hasta: FECHA_FIN });
const total = (xs: { monto: number }[]) => xs.reduce((s, x) => s + x.monto, 0);

test('los 4 clientes originales siguen y todos los montos son centavos enteros', async () => {
  const clientes = await providersMock.clientes.listar();
  const ids = clientes.map((c) => c.id);
  for (const id of ['c-lavadero', 'c-salon', 'c-restaurante', 'c-ganaderia']) assert.ok(ids.includes(id), id);
  for (const c of clientes) {
    const ventas = await providersMock.ventas.ventas(c.id, ultimos(120));
    assert.ok(ventas.length > 0, c.id);
    assert.ok(ventas.every((v) => Number.isInteger(v.monto) && v.monto > 0));
  }
});

test('hay 4 comercios por rubro y los ids son únicos (D28)', async () => {
  const clientes = await providersMock.clientes.listar();
  assert.equal(new Set(clientes.map((c) => c.id)).size, 16);
  for (const rubro of ['ganaderia', 'lavadero', 'restaurante', 'salon']) {
    assert.equal(clientes.filter((c) => c.rubro === rubro).length, 4, rubro);
  }
});

test('cada venta trae su producto y cada rubro vende más de uno (D28)', async () => {
  const clientes = await providersMock.clientes.listar();
  for (const c of clientes) {
    const ventas = await providersMock.ventas.ventas(c.id, ultimos(120));
    assert.ok(ventas.every((v) => v.producto.length > 0), c.id);
    assert.ok(new Set(ventas.map((v) => v.producto)).size > 1, c.id);
  }
});

test('los préstamos son coherentes: el total cubre el capital y la cuota es positiva (D28)', async () => {
  for (const c of await providersMock.clientes.listar()) {
    assert.ok(c.prestamo.totalAPagar >= c.prestamo.montoOtorgado, c.id);
    assert.ok(c.prestamo.cuotaSemanal > 0 && Number.isInteger(c.prestamo.totalAPagar), c.id);
  }
});

const RANGO_PAGOS = (inicio: string) => ({ desde: inicio, hasta: FECHA_FIN });
const diasEntre = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);

test('pagos: los originales pagan todas sus cuotas vencidas, a tiempo y por el monto de la cuota (D28)', async () => {
  for (const id of ['c-lavadero', 'c-salon', 'c-restaurante', 'c-ganaderia']) {
    const c = (await providersMock.clientes.obtener(id))!;
    const pagos = await providersMock.pagos.pagos(id, RANGO_PAGOS(c.prestamo.fechaInicio));
    const vencidas = Math.floor(diasEntre(c.prestamo.fechaInicio, FECHA_FIN) / 7);
    assert.equal(pagos.length, vencidas, id);
    pagos.forEach((p, i) => {
      assert.equal(p.monto, c.prestamo.cuotaSemanal, id);
      assert.equal(p.fecha, sumarDias(c.prestamo.fechaInicio, 7 * (i + 1)), id);
      assert.equal(p.clienteId, id);
    });
  }
});

test('pagos: se filtran por rango y nadie pagó más que su total (D28)', async () => {
  const c = (await providersMock.clientes.obtener('c-ganaderia'))!;
  const ultimas4 = await providersMock.pagos.pagos(c.id, { desde: sumarDias(FECHA_FIN, -27), hasta: FECHA_FIN });
  assert.equal(ultimas4.length, 4);
  for (const cl of await providersMock.clientes.listar()) {
    const todos = await providersMock.pagos.pagos(cl.id, RANGO_PAGOS(cl.prestamo.fechaInicio));
    assert.ok(total(todos) <= cl.prestamo.totalAPagar, cl.id);
  }
});

test('pagos: los comercios nuevos traen atrasos y préstamos saldados a propósito (D28)', async () => {
  const cuotasPagas = async (id: string) => {
    const c = (await providersMock.clientes.obtener(id))!;
    const pagos = await providersMock.pagos.pagos(id, RANGO_PAGOS(c.prestamo.fechaInicio));
    return { c, pagos, vencidas: Math.floor(diasEntre(c.prestamo.fechaInicio, FECHA_FIN) / 7) };
  };
  const uno = await cuotasPagas('c-lavadero-3');
  assert.equal(uno.vencidas - uno.pagos.length, 1);
  const dos = await cuotasPagas('c-lavadero-4');
  assert.equal(dos.vencidas - dos.pagos.length, 2);
  for (const id of ['c-ganaderia-4', 'c-restaurante-4']) {
    const saldado = await cuotasPagas(id);
    assert.equal(total(saldado.pagos), saldado.c.prestamo.totalAPagar, id);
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
