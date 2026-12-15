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

import { consultaPeriodos, periodosDesdeConsulta } from './periodo.ts';

test('periodosDesdeConsulta: gráfico, medios y producto se eligen por separado y cada uno cae en 90', () => {
  assert.deepEqual(periodosDesdeConsulta({}), { periodo: 90, medios: 90, producto: 90 });
  assert.deepEqual(periodosDesdeConsulta({ periodo: '30', medios: '60', producto: '30' }), { periodo: 30, medios: 60, producto: 30 });
  assert.deepEqual(periodosDesdeConsulta({ medios: '60' }), { periodo: 90, medios: 60, producto: 90 });
  assert.deepEqual(periodosDesdeConsulta({ periodo: ['30', '60'], medios: 'x', producto: '45' }), { periodo: 90, medios: 90, producto: 90 }); // repetido o raro: 90
});

test('consultaPeriodos: cambia un solo selector y conserva los otros', () => {
  const actual = { periodo: 30 as const, medios: 90 as const, producto: 60 as const };
  assert.equal(consultaPeriodos(actual, 'medios', 60), '?periodo=30&medios=60&producto=60');
  assert.equal(consultaPeriodos(actual, 'periodo', 90), '?periodo=90&producto=60'); // el que se toca va explícito; los que están en 90 se omiten
  assert.equal(consultaPeriodos({ periodo: 90, medios: 90, producto: 90 }, 'producto', 30), '?producto=30');
});

import { consultaTipos, tiposDesdeConsulta, TIPOS_POR_DEFECTO } from './periodo.ts';

test('tiposDesdeConsulta: tipo de gráfico de ventas y de medios; un valor raro cae en el actual (barras / barra)', () => {
  assert.deepEqual(tiposDesdeConsulta({}), TIPOS_POR_DEFECTO);
  assert.deepEqual(tiposDesdeConsulta({ grafico: 'lineas', graficomedios: 'dona' }), { grafico: 'lineas', graficomedios: 'dona' });
  assert.deepEqual(tiposDesdeConsulta({ grafico: 'area' }), { grafico: 'area', graficomedios: 'barra' });
  assert.deepEqual(tiposDesdeConsulta({ grafico: 'pastel', graficomedios: ['dona', 'barra'] }), TIPOS_POR_DEFECTO);
});

test('consultas: tocar un período conserva los tipos y tocar un tipo conserva los períodos', () => {
  const periodos = { periodo: 30 as const, medios: 90 as const, producto: 90 as const };
  const tipos = { grafico: 'lineas' as const, graficomedios: 'barra' as const };
  assert.equal(consultaPeriodos(periodos, 'medios', 60, tipos), '?periodo=30&medios=60&grafico=lineas');
  assert.equal(consultaTipos(periodos, tipos, 'graficomedios', 'dona'), '?periodo=30&grafico=lineas&graficomedios=dona');
  assert.equal(consultaTipos(periodos, tipos, 'grafico', 'barras'), '?periodo=30&grafico=barras'); // el que se toca va explícito
  assert.equal(consultaTipos({ periodo: 90, medios: 90, producto: 90 }, TIPOS_POR_DEFECTO, 'grafico', 'area'), '?grafico=area');
});
