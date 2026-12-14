import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearProviders } from '../providers/index.ts';
import type { Cliente, Venta } from '../domain/types.ts';
import { sumarDias } from '../domain/fechas.ts';
import { construirCartera } from './cartera.ts';
import type { DatosCliente } from './datos.ts';
import { informeCartera, informeCliente } from './informe.ts';

const CORTE = '2026-12-13';
const hace = (dias: number) => sumarDias(CORTE, -dias);
const v = (fecha: string, monto: number): Venta => ({ id: `${fecha}-${monto}`, clienteId: 'x', fecha, monto, canal: 'caja', medio: 'tarjeta', producto: 'x' });
const cliente: Cliente = {
  id: 'x', nombre: 'Negocio X', rubro: 'salon', prestamo: { montoOtorgado: 5_000_000, totalAPagar: 0, cuotaSemanal: 1000, fechaInicio: '2026-06-01' },
};

test('informeCliente: reúne resumen, métricas, serie, alertas y conciliación de un cliente armado a mano', () => {
  const datos: DatosCliente = {
    cliente, ventas: [v(hace(1), 12_000), v(hace(40), 6_000)], depositos: [], pagos: [], rango: { desde: '2026-08-16', hasta: CORTE },
  };
  const informe = informeCliente(datos);
  assert.equal(informe.clienteId, 'x');
  assert.equal(informe.nombre, 'Negocio X');
  assert.equal(informe.rubro, 'salon');
  assert.deepEqual(informe.prestamo, cliente.prestamo);
  assert.equal(informe.fechaCorte, CORTE);
  assert.equal(informe.estado, 'ok');
  assert.deepEqual(informe.ventas, { d7: 12_000, d30: 12_000, d90: 18_000 });
  assert.equal(informe.variacion30d, 1);
  assert.equal(informe.cobertura, 3);
  assert.equal(informe.ticketPromedio, 9_000); // 18.000 / 2 ventas en 90 días (D19)
  assert.deepEqual(informe.mezclaMedios, { efectivo: 0, tarjeta: 1, online: 0 });
  assert.equal(informe.mejorPeorDia?.mejor.dia, 6); // sábado 12-12
  assert.equal(informe.serie.length, 90);
  assert.deepEqual(informe.serie[88], { fecha: hace(1), caja: 12_000, web: 0 });
  assert.deepEqual(informe.alertas, []);
  assert.equal(informe.conciliacion.semanas.length, 4);
  assert.deepEqual(informe.conciliacion.pendiente, { efectivo: 0, tarjetas: 0 });
});

// Los escenarios de PLAN son de los 4 clientes originales; el mock tiene más comercios desde D28.
const ORIGINALES = ['c-lavadero', 'c-salon', 'c-restaurante', 'c-ganaderia'];
async function cargarMock(): Promise<DatosCliente[]> {
  const p = crearProviders('mock');
  const hasta = p.fechaCorte();
  const rango = { desde: sumarDias(hasta, -119), hasta };
  return Promise.all(
    (await p.clientes.listar()).filter((c) => ORIGINALES.includes(c.id)).map(async (c) => ({
      cliente: c, ventas: await p.ventas.ventas(c.id, rango), depositos: await p.banco.depositos(c.id, rango),
      pagos: await p.pagos.pagos(c.id, { desde: c.prestamo.fechaInicio, hasta }), rango,
    })),
  );
}

test('PLAN: el informe de c-salon contiene la alerta de caída y la conciliación', async () => {
  const salon = (await cargarMock()).find((d) => d.cliente.id === 'c-salon')!;
  const informe = informeCliente(salon);
  assert.equal(informe.estado, 'riesgo');
  assert.deepEqual(informe.alertas.map((a) => a.tipo), ['caida_ventas']);
  assert.equal(informe.conciliacion.semanas.length, 4);
  assert.ok(informe.conciliacion.semanas.every((s) => !s.total.marcada));
  assert.ok(informe.variacion30d !== null && informe.variacion30d < -0.1);
  // El mejor día del salón es el sábado y cierra los domingos: la métrica lo refleja.
  assert.equal(informe.mejorPeorDia?.peor.dia, 0);
  assert.equal(informe.mejorPeorDia?.peor.promedio, 0);
});

test('PLAN: el informe de c-restaurante contiene la alerta y las semanas de conciliación con faltante', async () => {
  const restaurante = (await cargarMock()).find((d) => d.cliente.id === 'c-restaurante')!;
  const informe = informeCliente(restaurante);
  assert.equal(informe.estado, 'riesgo');
  assert.deepEqual(informe.alertas.map((a) => a.tipo), ['conciliacion']);
  const marcadas = informe.conciliacion.semanas.filter((s) => s.efectivo.marcada).map((s) => s.lunes);
  assert.deepEqual(marcadas, ['2026-11-16', '2026-11-23', '2026-11-30']);
  assert.equal(informe.conciliacion.semanas.length, 4);
});

test('PLAN: los informes de c-lavadero y c-ganaderia salen sin alertas', async () => {
  const sanos = (await cargarMock()).filter((d) => d.cliente.id === 'c-lavadero' || d.cliente.id === 'c-ganaderia');
  assert.equal(sanos.length, 2);
  for (const d of sanos) {
    const informe = informeCliente(d);
    assert.deepEqual(informe.alertas, [], d.cliente.id);
    assert.equal(informe.estado, 'ok');
  }
});

test('el informe es dato plano: sobrevive a JSON sin perder nada (listo para PDF o para la UI)', async () => {
  for (const d of await cargarMock()) {
    const informe = informeCliente(d);
    assert.deepEqual(JSON.parse(JSON.stringify(informe)), informe, d.cliente.id);
  }
});

test('informeCartera: la cartera ordenada y un informe por cliente en el mismo orden', async () => {
  const todos = await cargarMock();
  const informe = informeCartera(todos, CORTE);
  assert.equal(informe.fechaCorte, CORTE);
  assert.deepEqual(informe.cartera, construirCartera(todos));
  assert.deepEqual(informe.clientes.map((c) => c.clienteId), ['c-salon', 'c-restaurante', 'c-ganaderia', 'c-lavadero']);
  assert.deepEqual(informe.clientes.map((c) => c.alertas), informe.cartera.map((f) => f.alertas));
});

test('informeCartera: si algún cliente tiene otra fecha de corte es un error, no un informe mezclado', async () => {
  const [primero] = await cargarMock();
  assert.throws(() => informeCartera([primero!], '2026-12-12'), RangeError);
});
