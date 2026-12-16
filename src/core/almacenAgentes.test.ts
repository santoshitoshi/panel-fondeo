import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ALMACEN_VACIO, CLAVE_ALMACEN, leerAlmacen, serializarAlmacen, type AlmacenAgentes } from './almacenAgentes.ts';
import { CONFIGS_PREDETERMINADAS } from './agentes.ts';

test('el almacén vacío: configuración de fábrica, sin bandeja ni actividad', () => {
  assert.equal(CLAVE_ALMACEN, 'panel-fondeo:agentes:v1');
  assert.deepEqual(ALMACEN_VACIO, { configs: CONFIGS_PREDETERMINADAS, ultimos: {}, ejecuciones: {}, bandeja: [], actividad: [] });
});

test('leerAlmacen: texto nulo, roto o de otra versión cae en el vacío', () => {
  for (const malo of [null, '', 'no es json', '[]', '{"version":9}', '{"version":1,"configs":5}x']) {
    assert.deepEqual(leerAlmacen(malo).bandeja, [], String(malo));
    assert.deepEqual(leerAlmacen(malo).configs, CONFIGS_PREDETERMINADAS);
  }
});

test('ida y vuelta: lo que se guarda es lo que se lee', () => {
  const a: AlmacenAgentes = {
    configs: { ...CONFIGS_PREDETERMINADAS, prestamista: { activo: true, dia: 5 } },
    ultimos: { cobranza: { fecha: '2026-12-13', texto: '4 avisos preparados', tono: 'pendiente' } },
    ejecuciones: { cobranza: ['2026-12-12', '2026-12-13'] },
    bandeja: [{ id: 'x', agente: 'informe_prestamista', clienteId: null, fecha: '2026-12-13', canal: 'email', partes: ['informe_prestamista'], mes: null, titulo: 'Prestamista', resumen: 'Resumen de diciembre 2026', estado: 'pendiente' }],
    actividad: [{ id: 'r1', fecha: '2026-12-13', agente: 'informe_prestamista', accion: 'preparado', detalle: 'Informe armado', clienteId: null, preparadoPor: { usuario: 'analista', rol: 'analista' }, aprobadoPor: null }],
  };
  assert.deepEqual(leerAlmacen(serializarAlmacen(a)), a);
});

test('leerAlmacen: un último resultado inválido se descarta, el resto se conserva', () => {
  const texto = JSON.stringify({ version: 1, configs: {}, ultimos: { cobranza: { fecha: 'x', texto: 1, tono: 'ok' }, resumen_diario: { fecha: '2026-12-13', texto: 'Entregado', tono: 'ok' }, otro: { fecha: '2026-12-13', texto: 'a', tono: 'ok' } }, bandeja: [], actividad: [] });
  assert.deepEqual(leerAlmacen(texto).ultimos, { resumen_diario: { fecha: '2026-12-13', texto: 'Entregado', tono: 'ok' } });
});
