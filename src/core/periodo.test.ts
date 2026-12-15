import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearProviders } from '../providers/index.ts';
import { sumarDias } from '../domain/fechas.ts';
import { informeCliente } from './informe.ts';
import { PERIODO_POR_DEFECTO, PERIODOS, periodoDesdeTexto, vistaDelPeriodo } from './periodo.ts';

test('periodoDesdeTexto: acepta 30, 60 y 90; cualquier otra cosa cae en 90', () => {
  assert.deepEqual(PERIODOS, [30, 60, 90]);
  assert.equal(PERIODO_POR_DEFECTO, 90);
  assert.equal(periodoDesdeTexto('30'), 30);
  assert.equal(periodoDesdeTexto('60'), 60);
  assert.equal(periodoDesdeTexto('90'), 90);
  for (const raro of [null, undefined, '', '45', '30 ', 'abc', '0']) assert.equal(periodoDesdeTexto(raro), 90);
});

test('vistaDelPeriodo: la serie, los medios y el producto cubren solo los últimos N días', async () => {
  const p = crearProviders('mock');
  const hasta = p.fechaCorte();
  const rango = { desde: sumarDias(hasta, -119), hasta };
  const cliente = await p.clientes.obtener('c-restaurante');
  assert.ok(cliente);
  const [ventas, depositos, pagos] = await Promise.all([
    p.ventas.ventas(cliente.id, rango), p.banco.depositos(cliente.id, rango), p.pagos.pagos(cliente.id, { desde: cliente.prestamo.fechaInicio, hasta }),
  ]);
  const informe = informeCliente({ cliente, ventas, depositos, pagos, rango });

  for (const n of PERIODOS) {
    const vista = vistaDelPeriodo(informe, n);
    assert.equal(vista.periodo, n);
    assert.equal(vista.serie.length, n);
    assert.equal(vista.serie.at(-1)?.fecha, hasta);
    const sumaSerie = vista.serie.reduce((t, d) => t + d.caja + d.web, 0);
    const sumaMedios = Object.values(vista.montosMedios!).reduce((t, m) => t + m, 0);
    assert.equal(sumaMedios, sumaSerie, `los medios de ${n} días suman lo mismo que el gráfico`);
  }
  assert.equal(vistaDelPeriodo(informe, 30).serie.reduce((t, d) => t + d.caja + d.web, 0), informe.ventas.d30);
  assert.equal(vistaDelPeriodo(informe, 90).serie.reduce((t, d) => t + d.caja + d.web, 0), informe.ventas.d90);
  assert.deepEqual(vistaDelPeriodo(informe, 90).productoTop, informe.productoTop);
  assert.deepEqual(vistaDelPeriodo(informe, 90).mezclaMedios, informe.mezclaMedios);
  assert.ok(vistaDelPeriodo(informe, 30).productoTop!.monto <= vistaDelPeriodo(informe, 90).productoTop!.monto);
});
