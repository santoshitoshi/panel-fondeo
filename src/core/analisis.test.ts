import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Cliente, Pago, Venta } from '../domain/types.ts';
import type { DatosCliente } from './datos.ts';
import { informeCartera } from './informe.ts';
import { crearProviders } from '../providers/index.ts';
import { mesesDisponibles, resumenesMensuales } from './analisis.ts';

const CORTE = '2026-12-13';
const cliente: Cliente = {
  id: 'x', nombre: 'Negocio X', rubro: 'salon', prestamo: { montoOtorgado: 5_000_000, totalAPagar: 6_000_000, cuotaSemanal: 100_000, fechaInicio: '2026-09-01' },
};
let seq = 0;
const v = (fecha: string, monto: number, extra: Partial<Venta> = {}): Venta => ({
  id: `v${seq++}`, clienteId: 'x', fecha, monto, canal: 'caja', medio: 'tarjeta', producto: 'corte', ...extra,
});
const pago = (fecha: string, monto: number): Pago => ({ id: `p${seq++}`, clienteId: 'x', fecha, monto });

const datos = (ventas: Venta[], pagos: Pago[] = []): DatosCliente => ({ cliente, ventas, depositos: [], pagos, rango: { desde: '2026-08-16', hasta: CORTE } });

test('meses: solo los que tienen datos desde el día 1, y el del corte queda parcial', () => {
  const meses = resumenesMensuales(datos([]));
  assert.deepEqual(meses.map((m) => m.mes), ['2026-09', '2026-10', '2026-11', '2026-12']);
  assert.equal(meses[2]!.parcial, false);
  assert.equal(meses[2]!.hasta, '2026-11-30');
  assert.equal(meses[3]!.parcial, true);
  assert.equal(meses[3]!.hasta, CORTE);
  assert.equal(meses[3]!.dias, 13);
});

test('mesesDisponibles: del más nuevo al más viejo', () => {
  assert.deepEqual(mesesDisponibles(resumenesMensuales(datos([]))), ['2026-12', '2026-11', '2026-10', '2026-09']);
});

test('totales del mes: por canal, por medio y producto top', () => {
  const ventas = [
    v('2026-11-05', 10_000, { canal: 'caja', medio: 'efectivo', producto: 'corte' }),
    v('2026-11-06', 5_000, { canal: 'web', medio: 'online', producto: 'tinte' }),
    v('2026-11-07', 2_000, { canal: 'caja', medio: 'tarjeta', producto: 'tinte' }),
    v('2026-10-31', 99_000),
  ];
  const nov = resumenesMensuales(datos(ventas)).find((m) => m.mes === '2026-11')!;
  assert.equal(nov.total, 17_000);
  assert.deepEqual({ caja: nov.caja, web: nov.web }, { caja: 12_000, web: 5_000 });
  assert.deepEqual(nov.montosMedios, { efectivo: 10_000, tarjeta: 2_000, online: 5_000, cripto: 0 });
});

test('el producto top es el de más monto', () => {
  const ventas = [v('2026-11-05', 10_000, { producto: 'corte' }), v('2026-11-06', 7_000, { producto: 'tinte' })];
  const nov = resumenesMensuales(datos(ventas)).find((m) => m.mes === '2026-11')!;
  assert.equal(nov.productoTop?.producto, 'corte');
  assert.equal(nov.productoTop?.monto, 10_000);
});

test('comparación: contra el mes anterior completo; el mes parcial se compara con los mismos días', () => {
  const ventas = [v('2026-10-05', 20_000), v('2026-11-05', 10_000), v('2026-11-20', 3_000), v('2026-12-05', 4_000)];
  const m = Object.fromEntries(resumenesMensuales(datos(ventas)).map((x) => [x.mes, x]));
  assert.equal(m['2026-11']!.previo?.total, 20_000);
  assert.equal(m['2026-11']!.variacion, (13_000 - 20_000) / 20_000);
  // Diciembre llega al 13: se compara con los primeros 13 días de noviembre (solo cuenta la venta del día 5).
  assert.equal(m['2026-12']!.previo?.total, 10_000);
  assert.equal(m['2026-12']!.variacion, (4_000 - 10_000) / 10_000);
  // Septiembre es el primer mes con datos completos: no hay con qué comparar.
  assert.equal(m['2026-09']!.previo, null);
  assert.equal(m['2026-09']!.variacion, null);
});

test('sin ventas en el mes anterior no hay variación (no se divide por cero)', () => {
  const m = resumenesMensuales(datos([v('2026-11-05', 1_000)])).find((x) => x.mes === '2026-11')!;
  assert.equal(m.previo?.total, 0);
  assert.equal(m.variacion, null);
});

test('pagos del mes y cuotas atrasadas al cierre del mes', () => {
  // Cuota de 1.000 por semana desde el 1 de septiembre. Pagó una cuota en noviembre.
  const nov = resumenesMensuales(datos([], [pago('2026-11-10', 100_000)])).find((x) => x.mes === '2026-11')!;
  assert.deepEqual(nov.pagos, { cantidad: 1, monto: 100_000 });
  assert.ok(nov.cuotasAtrasadasAlCierre > 0);
  assert.equal(nov.saldadoAlCierre, false);
});

test('alertas del mes: sin 70 días de historia al cierre no se evalúan (null); con historia, sí', () => {
  const m = Object.fromEntries(resumenesMensuales(datos([v('2026-10-05', 1_000)])).map((x) => [x.mes, x]));
  assert.equal(m['2026-09']!.alertas, null);
  assert.equal(m['2026-09']!.estado, null);
  assert.ok(Array.isArray(m['2026-11']!.alertas));
  assert.ok(m['2026-11']!.estado !== null);
});

test('con los datos simulados: los meses suman las ventas de la ventana y todo cliente tiene 4 meses', async () => {
  const p = crearProviders('mock');
  const hasta = p.fechaCorte();
  const lista = await p.clientes.listar();
  const rango = { desde: '2026-08-16', hasta };
  const todos: DatosCliente[] = await Promise.all(lista.map(async (c) => ({
    cliente: c, ventas: await p.ventas.ventas(c.id, rango), depositos: await p.banco.depositos(c.id, rango), pagos: await p.pagos.pagos(c.id, { desde: c.prestamo.fechaInicio, hasta }), rango,
  })));
  const informe = informeCartera(todos, hasta);
  for (const [i, c] of informe.clientes.entries()) {
    assert.deepEqual(c.meses.map((m) => m.mes), ['2026-09', '2026-10', '2026-11', '2026-12'], c.clienteId);
    const datosC = todos.find((d) => d.cliente.id === c.clienteId)!;
    const deSep = datosC.ventas.filter((x) => x.fecha >= '2026-09-01').reduce((s, x) => s + x.monto, 0);
    assert.equal(c.meses.reduce((s, m) => s + m.total, 0), deSep, `${c.clienteId} #${i}`);
  }
});
