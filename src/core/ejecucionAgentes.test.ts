import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cargarCartera } from '../ui/datos/cargarCartera.ts';
import { CONFIGS_PREDETERMINADAS } from './agentes.ts';
import { ALMACEN_VACIO, type AlmacenAgentes } from './almacenAgentes.ts';
import { CONFIG_PREDETERMINADA, agregarEnviado, type Guardado } from './envios.ts';
import { aplicarEntrega, aplicarPreparacion, proximaEnTexto, type Preparado } from './ejecucionAgentes.ts';
import { casosDeCobranza, itemsDeCobranza, textoTareaAnalista } from './cobranzaPreventiva.ts';
import { itemPrestamista } from './informePrestamista.ts';
import { redactarResumenCarteraDemo } from './resumenCartera.ts';

const ana = { usuario: 'analista', rol: 'analista' } as const;
const config = { ...CONFIGS_PREDETERMINADAS.cobranza, activo: true };

async function preparadoCobranza(): Promise<Preparado> {
  const informe = await cargarCartera();
  const casos = casosDeCobranza(informe, config);
  return {
    fecha: informe.fechaCorte, items: itemsDeCobranza(casos, {}), vistaPrevia: null,
    avisosAlAnalista: casos.filter((c) => c.avisoAnalista).map((c) => ({ clienteId: c.clienteId, nombre: c.nombre, texto: textoTareaAnalista(c) })),
  };
}

test('simular la cobranza: los avisos quedan pendientes, las tareas del analista van a la actividad y el último resultado lo cuenta', async () => {
  const { almacen, resumen } = aplicarPreparacion(ALMACEN_VACIO, 'cobranza', await preparadoCobranza(), ana, {});
  assert.deepEqual(almacen.bandeja.map((i) => [i.clienteId, i.estado]).sort(), [['c-autos', 'pendiente'], ['c-ferreteria', 'pendiente'], ['c-lavadero', 'pendiente'], ['c-lavadero-3', 'pendiente'], ['c-lavadero-4', 'pendiente']]);
  const acciones = almacen.actividad.map((r) => r.accion);
  assert.equal(acciones.filter((a) => a === 'preparado').length, 5);
  assert.equal(acciones.filter((a) => a === 'tarea_analista').length, 3);
  assert.ok(almacen.actividad.every((r) => r.agente === 'cobranza' && r.preparadoPor?.usuario === 'analista' && r.aprobadoPor === null && r.fecha === '2026-12-13'));
  assert.deepEqual(almacen.ultimos.cobranza, { fecha: '2026-12-13', texto: '5 mensajes pendientes de aprobación · 3 avisos al analista', tono: 'pendiente' });
  assert.deepEqual(resumen, { nuevos: 5, repetidos: 0, pospuestos: 0, tareas: 3 });
});

test('simular dos veces no duplica nada (ni la bandeja ni la actividad)', async () => {
  const p = await preparadoCobranza();
  const una = aplicarPreparacion(ALMACEN_VACIO, 'cobranza', p, ana, {}).almacen;
  const dos = aplicarPreparacion(una, 'cobranza', p, ana, {});
  assert.equal(dos.almacen.bandeja.length, 5);
  assert.equal(dos.almacen.actividad.length, una.actividad.length);
  assert.deepEqual(dos.resumen, { nuevos: 0, repetidos: 5, pospuestos: 0, tareas: 0 });
  assert.equal(dos.almacen.ultimos.cobranza!.texto, 'Sin novedades: ya estaba preparado');
});

test('si el cliente ya recibió un mensaje ese día, el aviso se pospone y queda anotado (un mensaje por cliente y día)', async () => {
  const enviado: Guardado = agregarEnviado({ config: CONFIG_PREDETERMINADA, historial: [] }, { mes: '2026-11', canal: 'email', destinatario: 'x@y.example', fecha: '2026-12-13' }, '2026-11-email');
  const { almacen, resumen } = aplicarPreparacion(ALMACEN_VACIO, 'cobranza', await preparadoCobranza(), ana, { 'c-lavadero-3': enviado });
  assert.deepEqual(almacen.bandeja.map((i) => i.clienteId).sort(), ['c-autos', 'c-ferreteria', 'c-lavadero', 'c-lavadero-4']);
  const pospuesto = almacen.actividad.find((r) => r.accion === 'pospuesto')!;
  assert.equal(pospuesto.clienteId, 'c-lavadero-3');
  assert.equal(resumen.pospuestos, 1);
  assert.match(almacen.ultimos.cobranza!.texto, /1 pospuesto/);
});

test('simular el informe al prestamista: una fila pendiente sin comercio', async () => {
  const resumen = redactarResumenCarteraDemo(await cargarCartera());
  const p: Preparado = { fecha: resumen.corte, items: [itemPrestamista(resumen)], avisosAlAnalista: [], vistaPrevia: null };
  const { almacen } = aplicarPreparacion(ALMACEN_VACIO, 'informe_prestamista', p, ana, {});
  assert.equal(almacen.bandeja.length, 1);
  assert.equal(almacen.bandeja[0]!.clienteId, null);
  assert.equal(almacen.ultimos.informe_prestamista!.texto, '1 mensaje pendiente de aprobación');
});

test('sin nada que avisar: resultado vacío y sin registros', () => {
  const { almacen } = aplicarPreparacion(ALMACEN_VACIO, 'cobranza', { fecha: '2026-12-13', items: [], avisosAlAnalista: [], vistaPrevia: null }, ana, {});
  assert.deepEqual(almacen.ultimos.cobranza, { fecha: '2026-12-13', texto: 'Nada que avisar hoy', tono: 'vacio' });
  assert.equal(almacen.actividad.length, 0);
});

test('no modifica el almacén que recibe', async () => {
  const antes: AlmacenAgentes = structuredClone(ALMACEN_VACIO);
  aplicarPreparacion(antes, 'cobranza', await preparadoCobranza(), ana, {});
  assert.deepEqual(antes, ALMACEN_VACIO);
});

test('entregar el resumen diario: se anota quién y a quién, y cada entrega queda en la actividad', () => {
  const e = { fecha: '2026-12-13', acciones: 8, avisosAlAnalista: 3, asunto: 'Acciones de hoy · 13 dic 2026', cuerpo: '...', destinatario: 'analista@fondeo.example' };
  const uno = aplicarEntrega(ALMACEN_VACIO, e, ana);
  assert.equal(uno.actividad[0]!.accion, 'entregado');
  assert.equal(uno.actividad[0]!.agente, 'resumen_diario');
  assert.equal(uno.actividad[0]!.detalle, '8 acciones y 3 avisos de cobranza, a analista@fondeo.example');
  assert.deepEqual(uno.ultimos.resumen_diario, { fecha: '2026-12-13', texto: uno.actividad[0]!.detalle, tono: 'ok' });
  const dos = aplicarEntrega(uno, e, ana);
  assert.equal(dos.actividad.length, 2);
  assert.equal(new Set(dos.actividad.map((r) => r.id)).size, 2);
});

test('proximaEnTexto: "Apagado", la fecha, y la hora si la tiene', () => {
  assert.equal(proximaEnTexto(null), 'Apagado');
  assert.equal(proximaEnTexto({ fecha: '2027-01-05', hora: null }), '5 ene 2027');
  assert.equal(proximaEnTexto({ fecha: '2026-12-14', hora: 7 }), '14 dic 2026 · 7:00 a. m.');
  assert.equal(proximaEnTexto({ fecha: '2026-12-14', hora: 15 }), '14 dic 2026 · 3:00 p. m.');
  assert.equal(proximaEnTexto({ fecha: '2026-12-14', hora: 0 }), '14 dic 2026 · 12:00 a. m.');
});
