import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cargarCartera } from '../ui/datos/cargarCartera.ts';
import { accionesDeHoy, ETIQUETA_DEMO, redactarResumenCarteraDemo, tonoDeCobranza } from './resumenCartera.ts';

test('resumen de la cartera: está rotulado como análisis de demostración', async () => {
  const r = redactarResumenCarteraDemo(await cargarCartera());
  assert.deepEqual(r.origen, { tipo: 'demo', etiqueta: 'Análisis de demostración' });
  assert.equal(ETIQUETA_DEMO, 'Análisis de demostración');
});

test('resumen de la cartera: compara el mes en curso con el mismo tramo del mes anterior', async () => {
  const informe = await cargarCartera();
  const r = redactarResumenCarteraDemo(informe);
  assert.equal(r.mes, '2026-12');
  assert.equal(r.parcial, true);
  assert.equal(r.etiquetaMes, 'diciembre 2026');
  const { mensual } = informe.cobranza;
  assert.equal(r.cobranza.cobrado, mensual.cobradoMes);
  assert.equal(r.cobranza.porcentaje, mensual.porcentajeEsperado);
  assert.equal(r.cobranza.porcentajeAnterior, mensual.porcentajeEsperadoAnterior);
  assert.match(r.titular, /^En lo que va de diciembre la cartera cobró \d+% de lo esperado, contra \d+% en el mismo tramo del mes anterior\.$/);
});

test('resumen de la cartera: el sector que mejoró y el que empeoró salen de las ventas contra el mes anterior', async () => {
  const r = redactarResumenCarteraDemo(await cargarCartera());
  assert.equal(r.sectores.length, 5);
  const por = Object.fromEntries(r.sectores.map((s) => [s.sector, s.variacion!]));
  const mejor = Object.entries(por).sort((a, b) => b[1] - a[1])[0]!;
  const peor = Object.entries(por).sort((a, b) => a[1] - b[1])[0]!;
  assert.equal(r.mejoro, mejor[1] >= 0.05 ? mejor[0] : null);
  assert.equal(r.empeoro, peor[1] <= -0.05 ? peor[0] : null);
  assert.notEqual(r.mejoro, r.empeoro);
  for (const s of r.sectores) assert.ok(s.comparables <= s.ventas);
});

test('resumen de la cartera: las acciones de hoy son los comercios en Riesgo y los candidatos a renovar, cada uno con su id', async () => {
  const informe = await cargarCartera();
  const r = redactarResumenCarteraDemo(informe);
  const enRiesgo = informe.cartera.filter((f) => f.estado === 'riesgo').map((f) => f.clienteId);
  const candidatos = informe.cartera.filter((f) => f.candidatoRenovar).map((f) => f.clienteId);
  assert.deepEqual(r.acciones.filter((a) => a.tipo === 'riesgo').map((a) => a.clienteId), enRiesgo.slice(0, 5));
  assert.deepEqual(r.acciones.filter((a) => a.tipo === 'renovar').map((a) => a.clienteId).sort(), [...candidatos].sort());
  assert.ok(r.acciones.findIndex((a) => a.tipo === 'renovar') > r.acciones.findLastIndex((a) => a.tipo === 'riesgo'), 'primero los riesgos');
  for (const a of r.acciones) {
    assert.ok(informe.cartera.some((f) => f.clienteId === a.clienteId && f.nombre === a.nombre));
    assert.ok(a.texto.length > 0);
  }
});

test('resumen de la cartera: los principales riesgos cuentan los comercios en Riesgo y las cuotas atrasadas', async () => {
  const informe = await cargarCartera();
  const r = redactarResumenCarteraDemo(informe);
  const enRiesgo = informe.cartera.filter((f) => f.estado === 'riesgo').length;
  assert.ok(r.riesgos[0]!.startsWith(`${enRiesgo} comercios están en Riesgo de 32`), r.riesgos[0]);
  const atrasadas = informe.cartera.reduce((s, f) => s + f.cuotasAtrasadas, 0);
  assert.ok(r.riesgos.some((t) => t.startsWith(`${atrasadas} cuotas atrasadas`)));
});

test('resumen de la cartera: trae las proyecciones a 30, 60 y 90 días, con la banda ordenada y creciente', async () => {
  const r = redactarResumenCarteraDemo(await cargarCartera());
  assert.deepEqual(r.proyecciones.map((p) => p.dias), [30, 60, 90]);
  for (const p of r.proyecciones) {
    assert.ok(p.cobranza.bajo <= p.cobranza.central && p.cobranza.central <= p.cobranza.alto);
    assert.ok(p.cobranza.alto <= p.esperado);
    assert.ok(Number.isInteger(p.cobranza.central) && Number.isInteger(p.esperado));
  }
  assert.ok(r.proyecciones[0]!.esperado <= r.proyecciones[1]!.esperado && r.proyecciones[1]!.esperado <= r.proyecciones[2]!.esperado);
});

test('resumen de la cartera: sobrevive a JSON.stringify (cruza de servidor a navegador)', async () => {
  const r = redactarResumenCarteraDemo(await cargarCartera());
  assert.deepEqual(JSON.parse(JSON.stringify(r)), r);
});

test('tonoDeCobranza: neutro por defecto, ámbar bajo 90% y rojo bajo 75% (los bordes son neutro y ámbar)', () => {
  assert.equal(tonoDeCobranza(null), 'neutro');
  assert.equal(tonoDeCobranza(1.2), 'neutro');
  assert.equal(tonoDeCobranza(0.9), 'neutro');
  assert.equal(tonoDeCobranza(0.8999), 'atencion');
  assert.equal(tonoDeCobranza(0.75), 'atencion');
  assert.equal(tonoDeCobranza(0.7499), 'riesgo');
  assert.equal(tonoDeCobranza(0), 'riesgo');
});

test('el titular del resumen sigue la cobranza, no la comparación con el mes anterior', async () => {
  const informe = await cargarCartera();
  const con = (porcentaje: number | null, anterior: number | null) => redactarResumenCarteraDemo({ ...informe, cobranza: { ...informe.cobranza, mensual: { ...informe.cobranza.mensual, porcentajeEsperado: porcentaje, porcentajeEsperadoAnterior: anterior } } }).tono;
  assert.equal(con(0.94, 1), 'neutro'); // bajó 6 puntos pero sigue sobre 90%
  assert.equal(con(0.85, 0.85), 'atencion');
  assert.equal(con(0.6, 0.6), 'riesgo');
  assert.equal(con(0.5, null), 'riesgo');
  assert.equal(con(null, null), 'neutro');
});

test('resumen de la cartera: cada punto trae un valor clave que coincide con los datos', async () => {
  const informe = await cargarCartera();
  const r = redactarResumenCarteraDemo(informe);
  for (const p of r.puntos) {
    assert.ok(p.clave.valor.length > 0, p.tema);
    assert.ok(['positivo', 'neutro', 'atencion', 'riesgo'].includes(p.clave.tono), p.tema);
  }
  const cobranza = r.puntos.find((p) => p.tema === 'cobranza')!;
  assert.equal(cobranza.clave.valor, `${Math.round(r.cobranza.porcentaje! * 100)}%`);
  const esperado = r.cobranza.porcentaje! < 0.75 ? 'riesgo' : r.cobranza.porcentaje! < 0.9 ? 'atencion' : 'positivo';
  assert.equal(cobranza.clave.tono, esperado);
  const saldo = r.puntos.find((p) => p.tema === 'saldo');
  if (saldo !== undefined) assert.match(saldo.clave.valor, /^[+-]?\d+%$/);
});

test('accionesDeHoy es la lista de "Acciones de hoy" del resumen: los agentes la reutilizan, no la recalculan', async () => {
  const informe = await cargarCartera();
  assert.deepEqual(accionesDeHoy(informe), redactarResumenCarteraDemo(informe).acciones);
  assert.ok(accionesDeHoy(informe).length > 0);
});
