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
  assert.deepEqual(informe.mezclaMedios, { efectivo: 0, tarjeta: 1, online: 0, cripto: 0 });
  assert.equal(informe.mejorPeorDia?.mejor.dia, 6); // sábado 12-12
  assert.equal(informe.serie.length, 90);
  assert.deepEqual(informe.serie[88], { fecha: hace(1), caja: 12_000, web: 0 });
  assert.deepEqual(informe.alertas, []);
  assert.equal(informe.conciliacion.semanas.length, 4);
  assert.deepEqual(informe.conciliacion.pendiente, { efectivo: 0, tarjetas: 0 });
});

// Los escenarios de PLAN son de los 4 clientes originales; el mock tiene más comercios desde D28.
const ORIGINALES = ['c-lavadero', 'c-salon', 'c-restaurante', 'c-ganaderia'];
async function cargarMock(todos = false): Promise<DatosCliente[]> {
  const p = crearProviders('mock');
  const hasta = p.fechaCorte();
  const rango = { desde: sumarDias(hasta, -119), hasta };
  return Promise.all(
    (await p.clientes.listar()).filter((c) => todos || ORIGINALES.includes(c.id)).map(async (c) => ({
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

// ---------- Préstamo, renovación, proyección y producto (D34) ----------

test('informeCliente: suma el estado del préstamo, la renovación, la proyección y el producto más vendido', () => {
  const prestamo = { montoOtorgado: 900_000, totalAPagar: 1_050_000, cuotaSemanal: 100_000, fechaInicio: '2026-11-02' };
  const pagos = Array.from({ length: 5 }, (_, i) => ({ id: `p${i}`, clienteId: 'x', fecha: sumarDias('2026-11-02', 7 * (i + 1)), monto: 100_000 }));
  const datos: DatosCliente = {
    cliente: { ...cliente, prestamo }, ventas: [{ ...v(hace(1), 12_000), producto: 'Corte' }, v(hace(40), 6_000)],
    depositos: [], pagos, rango: { desde: '2026-08-16', hasta: CORTE },
  };
  const informe = informeCliente(datos);
  assert.deepEqual(informe.prestamo, prestamo); // el préstamo original sigue donde estaba
  assert.equal(informe.estadoPrestamo.saldo, 550_000);
  assert.equal(informe.estadoPrestamo.proximoPago, '2026-12-14');
  assert.equal(informe.estadoPrestamo.fechaSaldo, '2027-01-18');
  assert.equal(informe.renovacion.yaElegible, false);
  assert.equal(informe.renovacion.fechaElegible, '2026-12-28');
  assert.equal(informe.proyeccion?.ventasSemanales.central, 4_800); // 4 · 12.000 / 10
  assert.equal(informe.proyeccion?.historial.length, 8);
  assert.deepEqual(informe.productoTop, { producto: 'Corte', monto: 12_000, participacion: 12_000 / 18_000 });
});

test('informeCliente: sin cuotas atrasadas y con alertas, la renovación dice por qué no se recomienda', async () => {
  const lavadero4 = (await cargarMock(true)).find((d) => d.cliente.id === 'c-lavadero-4')!;
  const informe = informeCliente(lavadero4);
  assert.equal(informe.estado, 'riesgo');
  assert.deepEqual(informe.alertas.map((a) => a.tipo), ['pagos_atrasados']);
  assert.equal(informe.estadoPrestamo.cuotasAtrasadas, 2);
  assert.equal(informe.renovacion.candidato, false);
});

test('PLAN D31: la ganadería sana es candidata a renovar; el restaurante puede aplicar pero no es candidato', async () => {
  const datos = await cargarMock();
  const ganaderia = informeCliente(datos.find((d) => d.cliente.id === 'c-ganaderia')!);
  assert.equal(ganaderia.renovacion.candidato, true);
  assert.equal(ganaderia.estadoPrestamo.cuotasAtrasadas, 0);
  assert.equal(ganaderia.estadoPrestamo.saldado, false);
  const restaurante = informeCliente(datos.find((d) => d.cliente.id === 'c-restaurante')!);
  assert.equal(restaurante.renovacion.yaElegible, true);
  assert.equal(restaurante.renovacion.candidato, false);
  assert.deepEqual(restaurante.renovacion.motivos, ['conciliacion']);
});

test('mock: todos los informes traen producto más vendido y proyección', async () => {
  for (const d of await cargarMock(true)) {
    const informe = informeCliente(d);
    assert.ok(informe.productoTop, d.cliente.id);
    assert.ok(informe.proyeccion, d.cliente.id);
    assert.equal(informe.proyeccion.historial.length, 8, d.cliente.id);
  }
});

test('D37: el informe trae los pagos hasta el corte, del más viejo al más nuevo', () => {
  const p = (id: string, fecha: string, monto: number) => ({ id, clienteId: 'x', fecha, monto });
  const pagos = [p('b', '2026-12-07', 100), p('a', '2026-11-30', 100), p('futuro', '2026-12-14', 100)];
  const informe = informeCliente({ cliente, ventas: [], depositos: [], pagos, rango: { desde: '2026-08-16', hasta: CORTE } });
  assert.deepEqual(informe.pagos.map((x) => x.id), ['a', 'b']);
});

test('D37: en el mock, los pagos de ganadería suman lo pagado del resumen del préstamo', async () => {
  const d = (await cargarMock()).find((x) => x.cliente.id === 'c-ganaderia')!;
  const informe = informeCliente(d);
  assert.equal(informe.pagos.reduce((s, x) => s + x.monto, 0), informe.estadoPrestamo.pagado);
  assert.ok(informe.pagos.length > 0);
});

test('D46: el informe trae los montos por medio de pago, que suman las ventas de 90 días', async () => {
  for (const d of await cargarMock()) {
    const informe = informeCliente(d);
    const m = informe.montosMedios!;
    assert.equal(m.efectivo + m.tarjeta + m.online, informe.ventas.d90, d.cliente.id);
    for (const medio of ['efectivo', 'tarjeta', 'online'] as const) {
      assert.ok(Math.abs(m[medio] / informe.ventas.d90 - informe.mezclaMedios![medio]) < 1e-12, `${d.cliente.id} ${medio}`);
    }
  }
});

test('informeCliente: dice cuántos días de historia hay y si alcanzan para la caída de ventas (D83)', () => {
  const base = { cliente, ventas: [], depositos: [], pagos: [] };
  const completo = informeCliente({ ...base, rango: { desde: '2026-08-16', hasta: CORTE } });
  assert.equal(completo.diasDeHistoria, 120);
  assert.equal(completo.historiaParaCaida, true);
  const corto = informeCliente({ ...base, rango: { desde: '2026-10-05', hasta: '2026-10-15' } });
  assert.equal(corto.diasDeHistoria, 11);
  assert.equal(corto.historiaParaCaida, false);
  const justo = informeCliente({ ...base, rango: { desde: sumarDias(CORTE, -69), hasta: CORTE } });
  assert.equal(justo.historiaParaCaida, true);
});
