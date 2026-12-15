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

test('hay 5 comercios por rubro original y los ids son únicos (D28)', async () => {
  const clientes = await providersMock.clientes.listar();
  assert.equal(new Set(clientes.map((c) => c.id)).size, 32);
  for (const rubro of ['ganaderia', 'lavadero', 'restaurante', 'salon']) {
    assert.equal(clientes.filter((c) => c.rubro === rubro).length, 5, rubro);
  }
});

test('D86: cada sector nuevo tiene 4 comercios de subrubros distintos y los 4 originales siguen primeros', async () => {
  const clientes = await providersMock.clientes.listar();
  assert.deepEqual(clientes.slice(0, 4).map((c) => c.id), ['c-lavadero', 'c-salon', 'c-restaurante', 'c-ganaderia']);
  const porSector = (rubros: string[]) => clientes.filter((c) => rubros.includes(c.rubro));
  const minorista = porSector(['colmado', 'minimercado', 'ferreteria', 'ropa', 'libreria']);
  const salud = porSector(['farmacia', 'clinica', 'consultorio', 'laboratorio', 'optica']);
  const turismo = porSector(['hotel', 'parador', 'tours', 'autos']);
  for (const grupo of [minorista, salud, turismo]) {
    assert.equal(grupo.length, 4);
    assert.equal(new Set(grupo.map((c) => c.rubro)).size, 4);
  }
  assert.equal(clientes.length, minorista.length + salud.length + turismo.length + 20);
});

// Semanas de 7 días que terminan en el corte, de la más vieja a la más nueva, de un comercio.
async function ventasPorSemana(id: string): Promise<number[]> {
  const ventas = await providersMock.ventas.ventas(id, ultimos(119)); // 17 semanas completas
  return Array.from({ length: 17 }, (_, i) => {
    const hasta = sumarDias(FECHA_FIN, -7 * (16 - i));
    return total(ventas.filter((v) => v.fecha > sumarDias(hasta, -7) && v.fecha <= hasta));
  });
}

test('D86: Turismo vende mucho más en diciembre (temporada alta) que en septiembre-octubre; Salud y Comercio no tienen ese salto', async () => {
  for (const id of ['c-hotel', 'c-parador', 'c-autos', 'c-tours']) {
    const semanas = await ventasPorSemana(id);
    const baja = semanas.slice(3, 9).reduce((s, x) => s + x, 0) / 6; // fines de agosto a mediados de octubre
    const alta = semanas.slice(-1)[0]!; // la semana que termina el 13 de diciembre
    assert.ok(alta > baja * 1.8, `${id}: baja ${Math.round(baja)} alta ${alta}`);
  }
  for (const id of ['c-colmado', 'c-farmacia', 'c-clinica']) {
    const semanas = await ventasPorSemana(id);
    const baja = semanas.slice(3, 9).reduce((s, x) => s + x, 0) / 6;
    assert.ok(semanas.slice(-1)[0]! < baja * 1.4, id);
  }
});

test('D86: Ropa y Tours cobran en cripto; en Salud no hay datos de pacientes, solo productos y servicios del comercio', async () => {
  const productos = new Set<string>();
  for (const id of ['c-farmacia', 'c-clinica', 'c-consultorio', 'c-optica']) {
    for (const v of await providersMock.ventas.ventas(id, ultimos(120))) productos.add(v.producto);
  }
  assert.ok(productos.size >= 10);
  for (const v of await providersMock.ventas.ventas('c-clinica', ultimos(120))) assert.deepEqual(Object.keys(v).sort(), ['canal', 'clienteId', 'fecha', 'id', 'medio', 'monto', 'producto'].concat(v.activo === undefined ? [] : ['activo']).sort());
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

// ---------- Cripto (D84, simulado) ----------

const CON_CRIPTO = ['c-ganaderia-5', 'c-restaurante-5', 'c-lavadero-5', 'c-salon-5', 'c-ropa', 'c-tours']; // D84 + D86

test('D84, D86: solo 6 comercios nuevos cobran 5-15% en cripto; los demás no', async () => {
  const clientes = await providersMock.clientes.listar();
  const rubros = new Set(clientes.filter((c) => CON_CRIPTO.includes(c.id)).map((c) => c.rubro));
  assert.deepEqual([...rubros].sort(), ['ganaderia', 'lavadero', 'restaurante', 'ropa', 'salon', 'tours']);
  for (const c of clientes) {
    const ventas = await providersMock.ventas.ventas(c.id, ultimos(120));
    const cripto = ventas.filter((v) => v.medio === 'cripto');
    if (!CON_CRIPTO.includes(c.id)) { assert.equal(cripto.length, 0, c.id); continue; }
    const parte = total(cripto) / total(ventas);
    assert.ok(parte >= 0.04 && parte <= 0.16, `${c.id}: ${(parte * 100).toFixed(1)}%`);
    assert.ok(cripto.every((v) => v.activo === 'USDC' || v.activo === 'USDT'));
    assert.ok(ventas.filter((v) => v.medio !== 'cripto').every((v) => v.activo === undefined));
  }
});

test('D84: cada cobro en cripto llega a la billetera con su hash, salvo el faltante de c-restaurante-5', async () => {
  for (const id of CON_CRIPTO) {
    const ventas = (await providersMock.ventas.ventas(id, ultimos(120))).filter((v) => v.medio === 'cripto');
    const trs = await providersMock.billetera.transferencias(id, ultimos(120));
    assert.ok(trs.every((t) => /^0x[0-9a-f]{64}$/.test(t.hash)), id);
    assert.equal(new Set(trs.map((t) => t.hash)).size, trs.length, `${id}: hashes únicos`);
    if (id === 'c-restaurante-5') assert.ok(total(trs) < total(ventas), 'faltante');
    else assert.equal(total(trs), total(ventas), id);
  }
  assert.deepEqual(await providersMock.billetera.transferencias('c-lavadero', ultimos(120)), []);
});

test('D84: algunas cuotas de los comercios con cripto se pagaron en USDC con hash; las de los demás, nunca', async () => {
  const todos = await providersMock.clientes.listar();
  for (const c of todos) {
    const pagos = await providersMock.pagos.pagos(c.id, { desde: '2026-01-01', hasta: FECHA_FIN });
    const enCripto = pagos.filter((p) => p.cripto !== undefined);
    if (!CON_CRIPTO.includes(c.id)) { assert.equal(enCripto.length, 0, c.id); continue; }
    assert.ok(enCripto.length > 0 && enCripto.length < pagos.length, c.id);
    assert.ok(enCripto.every((p) => p.cripto!.activo === 'USDC' && /^0x[0-9a-f]{64}$/.test(p.cripto!.hash)));
  }
});
