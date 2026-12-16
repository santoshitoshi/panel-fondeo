import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AGENTES, CATALOGO, CONFIGS_PREDETERMINADAS, DIAS_AVISO_ANALISTA_PREDETERMINADO, DIAS_FIRME_PREDETERMINADO, esAgente, ESCALONES, leerConfigs, proximaEjecucion, proximaEjecucionMensual, unidadDeEscalon } from './agentes.ts';

test('catálogo: los cuatro agentes, cada uno con su destino y si pasa por la bandeja de aprobación', () => {
  assert.deepEqual([...AGENTES], ['informe_cliente', 'informe_prestamista', 'cobranza', 'resumen_diario']);
  assert.deepEqual(AGENTES.map((a) => CATALOGO[a].destino), ['cliente', 'prestamista', 'cliente', 'analista']);
  // Lo que sale a un cliente o al prestamista se aprueba; el resumen del analista es interno.
  assert.deepEqual(AGENTES.map((a) => CATALOGO[a].requiereAprobacion), [true, true, true, false]);
  for (const a of AGENTES) assert.ok(CATALOGO[a].nombre.length > 0 && CATALOGO[a].descripcion.length > 0);
});

test('esAgente: solo los cuatro ids', () => {
  assert.ok(esAgente('cobranza'));
  assert.ok(!esAgente('otro') && !esAgente(null) && !esAgente(3));
});

test('configuración por defecto: todo apagado; cobranza avisa 2 días antes y escala a 1, 8 y 10 días de atraso', () => {
  assert.equal(DIAS_AVISO_ANALISTA_PREDETERMINADO, 10);
  assert.equal(DIAS_FIRME_PREDETERMINADO, 8);
  assert.deepEqual(CONFIGS_PREDETERMINADAS, {
    prestamista: { activo: false, dia: 1 },
    cobranza: { activo: false, diasAntes: 2, diasAmable: 1, diasFirme: 8, diasAnalista: 10 },
    resumenDiario: { activo: false, hora: 7 },
  });
});

test('leerConfigs: cualquier cosa que no sea un objeto cae en el predeterminado', () => {
  for (const malo of [null, undefined, 3, 'x', [], true]) assert.deepEqual(leerConfigs(malo), CONFIGS_PREDETERMINADAS, String(malo));
});

test('leerConfigs: acepta lo válido y corrige campo por campo', () => {
  const c = leerConfigs({
    prestamista: { activo: true, dia: 40 },
    cobranza: { activo: true, diasAntes: 3, diasAmable: 2, diasFirme: 10, diasAnalista: 20 },
    resumenDiario: { activo: 'si', hora: 25 },
  });
  assert.deepEqual(c.prestamista, { activo: true, dia: 1 });
  assert.deepEqual(c.cobranza, { activo: true, diasAntes: 3, diasAmable: 2, diasFirme: 10, diasAnalista: 20 });
  assert.deepEqual(c.resumenDiario, { activo: false, hora: 7 });
});

test('leerConfigs: los escalones de cobranza tienen que ir en orden creciente; si no, vuelven a los de fábrica', () => {
  const desordenado = leerConfigs({ cobranza: { activo: true, diasAntes: 2, diasAmable: 9, diasFirme: 5, diasAnalista: 15 } });
  assert.deepEqual(desordenado.cobranza, { activo: true, diasAntes: 2, diasAmable: 1, diasFirme: 8, diasAnalista: 10 });
  const decimal = leerConfigs({ cobranza: { activo: false, diasAntes: 1.5, diasAmable: 1, diasFirme: 8, diasAnalista: 15 } });
  assert.equal(decimal.cobranza.diasAntes, 2);
});

test('próxima ejecución mensual: el primer día del mes pedido que sea posterior a la fecha de los datos', () => {
  assert.equal(proximaEjecucionMensual(1, '2026-12-13'), '2027-01-01');
  assert.equal(proximaEjecucionMensual(15, '2026-12-13'), '2026-12-15');
  assert.equal(proximaEjecucionMensual(13, '2026-12-13'), '2027-01-13'); // el mismo día ya no cuenta: es posterior
  assert.equal(proximaEjecucionMensual(28, '2027-02-27'), '2027-02-28');
  assert.equal(proximaEjecucionMensual(5, '2026-12-31'), '2027-01-05');
});

test('próxima ejecución: apagado es null; los diarios corren al día siguiente; el informe mensual toma el primer día entre los comercios activos', () => {
  const on = { ...CONFIGS_PREDETERMINADAS, prestamista: { activo: true, dia: 5 }, cobranza: { ...CONFIGS_PREDETERMINADAS.cobranza, activo: true }, resumenDiario: { activo: true, hora: 9 } };
  assert.equal(proximaEjecucion('informe_prestamista', CONFIGS_PREDETERMINADAS, '2026-12-13', []), null);
  assert.deepEqual(proximaEjecucion('informe_prestamista', on, '2026-12-13', []), { fecha: '2027-01-05', hora: null });
  assert.deepEqual(proximaEjecucion('cobranza', on, '2026-12-13', []), { fecha: '2026-12-14', hora: null });
  assert.deepEqual(proximaEjecucion('resumen_diario', on, '2026-12-13', []), { fecha: '2026-12-14', hora: 9 });
  assert.equal(proximaEjecucion('informe_cliente', on, '2026-12-13', []), null); // ningún comercio activo
  assert.deepEqual(proximaEjecucion('informe_cliente', on, '2026-12-13', [20, 5, 28]), { fecha: '2026-12-20', hora: null });
});

test('D104: la línea de tiempo dice qué significa el número de cada escalón', () => {
  const c = CONFIGS_PREDETERMINADAS.cobranza;
  const linea = ESCALONES.map((e) => { const { antes, despues } = unidadDeEscalon(e, c[e]); return [antes, c[e], despues].filter((x) => x !== '').join(' '); });
  assert.deepEqual(linea, ['2 días antes', 'día 1', 'día 8', 'día 10']);
  assert.equal(unidadDeEscalon('diasAntes', 1).despues, 'día antes');
});
