// D106: qué agentes se ejecutaron en una fecha de datos, estén encendidos o apagados.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ALMACEN_VACIO, leerAlmacen, serializarAlmacen, type AlmacenAgentes } from './almacenAgentes.ts';
import { agentesEjecutados, aplicarEjecucion } from './agentesEjecutados.ts';
import type { RegistroActividad } from './actividad.ts';
import { agregarPendiente, leerGuardado } from './envios.ts';

const registro = (agente: RegistroActividad['agente'], accion: RegistroActividad['accion'], fecha = '2026-12-13'): RegistroActividad => ({
  id: `${accion}:${agente}:${fecha}`, fecha, agente, accion, detalle: 'x', clienteId: null, preparadoPor: null, aprobadoPor: null,
});

test('sin ejecuciones no hay ninguno', () => {
  assert.deepEqual(agentesEjecutados(ALMACEN_VACIO, {}, '2026-12-13'), []);
});

test('una ejecución cuenta aunque no haya dejado actividad, con el agente apagado, y sobrevive a otra de otra fecha', () => {
  let a = aplicarEjecucion(ALMACEN_VACIO, 'cobranza', { fecha: '2026-12-13', texto: 'Nada que avisar hoy', tono: 'vacio' });
  a = aplicarEjecucion(a, 'cobranza', { fecha: '2026-12-14', texto: 'Nada que avisar hoy', tono: 'vacio' });
  a = aplicarEjecucion(a, 'informe_cliente', { fecha: '2026-12-13', texto: '2 pendientes de aprobación', tono: 'pendiente' });
  assert.equal(a.configs.cobranza.activo, false);
  assert.deepEqual(agentesEjecutados(leerAlmacen(serializarAlmacen(a)), {}, '2026-12-13'), ['informe_cliente', 'cobranza']);
});

test('una ejecución con error no cuenta', () => {
  const a = aplicarEjecucion(ALMACEN_VACIO, 'informe_cliente', { fecha: '2026-12-13', texto: 'No pudimos enviar', tono: 'error' });
  assert.deepEqual(agentesEjecutados(a, {}, '2026-12-13'), []);
});

test('lo guardado antes de D106 se lee del último resultado y de la actividad; aprobar o rechazar no es ejecutar', () => {
  const viejo: AlmacenAgentes = {
    ...ALMACEN_VACIO,
    ultimos: { resumen_diario: { fecha: '2026-12-13', texto: 'Entregado', tono: 'ok' } },
    actividad: [registro('cobranza', 'tarea_analista'), registro('informe_prestamista', 'aprobado_enviado'), registro('informe_cliente', 'rechazado')],
  };
  assert.deepEqual(agentesEjecutados(viejo, {}, '2026-12-13'), ['cobranza', 'resumen_diario']);
});

test('el informe mensual enviado desde la Central o desde un comercio también cuenta', () => {
  const g = agregarPendiente(leerGuardado(null), { mes: '2026-11', canal: 'email', destinatario: 'a@b.example', fecha: '2026-12-13' }, 'e1');
  assert.deepEqual(agentesEjecutados(ALMACEN_VACIO, { 'c-salon': g }, '2026-12-13'), ['informe_cliente']);
  assert.deepEqual(agentesEjecutados(ALMACEN_VACIO, { 'c-salon': g }, '2026-12-12'), []);
});
