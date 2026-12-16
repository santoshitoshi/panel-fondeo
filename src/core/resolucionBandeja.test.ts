import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ALMACEN_VACIO, type AlmacenAgentes } from './almacenAgentes.ts';
import type { ItemBandeja } from './bandeja.ts';
import { CONFIG_PREDETERMINADA, agregarPendiente, type Guardado } from './envios.ts';
import { aplicarResolucion, avisoDeResolucion, filasDeBandeja } from './resolucionBandeja.ts';

const ana = { usuario: 'analista', rol: 'analista' } as const;
const sup = { usuario: 'supervisor', rol: 'supervisor' } as const;
const nombres = { 'c-1': 'Café Uno', 'c-2': 'Taller Dos' };

const aviso = (clienteId: string, fecha = '2026-12-13'): ItemBandeja => ({
  id: `cobranza:${clienteId}:${fecha}`, agente: 'cobranza', clienteId, fecha, canal: 'email', partes: ['amable'], mes: null,
  titulo: nombres[clienteId as 'c-1'] ?? clienteId, resumen: 'Aviso amable', estado: 'pendiente',
});
const prestamista: ItemBandeja = {
  id: 'informe_prestamista:2026-12-13', agente: 'informe_prestamista', clienteId: null, fecha: '2026-12-13', canal: 'email', partes: ['informe_prestamista'], mes: null,
  titulo: 'Informe de la cartera', resumen: 'Resumen de la cartera', estado: 'pendiente',
};
const conInformePendiente = (): Record<string, Guardado> => ({
  'c-1': agregarPendiente({ config: CONFIG_PREDETERMINADA, historial: [] }, { mes: '2026-11', canal: 'email', destinatario: 'a@b.example', fecha: '2026-12-13' }, '2026-11-email'),
});
const conAlmacen = (bandeja: ItemBandeja[], extra: Partial<AlmacenAgentes> = {}): AlmacenAgentes => ({ ...ALMACEN_VACIO, bandeja, ...extra });

test('la bandeja junta en una fila el informe mensual y el aviso del mismo cliente y día, y lista aparte lo del prestamista', () => {
  const filas = filasDeBandeja([aviso('c-1'), aviso('c-2'), prestamista], conInformePendiente(), nombres);
  assert.equal(filas.length, 3);
  const uno = filas.find((f) => f.clienteId === 'c-1')!;
  assert.deepEqual(uno.partes, ['informe_mensual', 'amable']);
  assert.deepEqual(uno.pedido.origenes, uno.origenes);
  assert.equal(uno.origenes.length, 2);
  const p = filas.find((f) => f.clienteId === null)!;
  assert.deepEqual(p.pedido, { origenes: [prestamista.id], clienteId: null, fecha: '2026-12-13', canal: 'email', partes: ['informe_prestamista'], mes: null });
});

test('lo ya resuelto no aparece en la bandeja', () => {
  assert.deepEqual(filasDeBandeja([{ ...aviso('c-1'), estado: 'aprobado' }, { ...prestamista, estado: 'rechazado' }], {}, nombres), []);
});

test('aprobar un mensaje combinado resuelve las dos fuentes y anota quién aprobó, un registro por agente', () => {
  const guardados = conInformePendiente();
  const filas = filasDeBandeja([aviso('c-1')], guardados, nombres);
  const previo = conAlmacen([aviso('c-1')], { actividad: [{ id: 'preparado:cobranza:c-1:2026-12-13', fecha: '2026-12-13', agente: 'cobranza', accion: 'preparado', detalle: 'x', clienteId: 'c-1', preparadoPor: ana, aprobadoPor: null }] });
  const r = aplicarResolucion({ almacen: previo, guardados }, filas, [{ origenes: filas[0]!.origenes, ok: true }], 'aprobar', sup);
  assert.equal(r.almacen.bandeja[0]!.estado, 'aprobado');
  assert.equal(r.guardados['c-1']!.historial[0]!.estado, 'enviado_simulado');
  assert.equal(r.almacen.actividad.length, 3);
  const nuevos = r.almacen.actividad.filter((a) => a.accion === 'aprobado_enviado');
  assert.deepEqual(nuevos.map((a) => a.agente).sort(), ['cobranza', 'informe_cliente']);
  assert.ok(nuevos.every((a) => a.aprobadoPor?.usuario === 'supervisor' && a.clienteId === 'c-1' && a.fecha === '2026-12-13'));
  assert.equal(nuevos.find((a) => a.agente === 'cobranza')!.preparadoPor?.usuario, 'analista'); // lo preparó el analista
  assert.deepEqual(r.resueltas, 1);
  assert.deepEqual(filasDeBandeja(r.almacen.bandeja, r.guardados, nombres), []);
});

test('rechazar quita el pendiente del informe mensual, marca rechazado el resto y no deja aprobadoPor', () => {
  const guardados = conInformePendiente();
  const filas = filasDeBandeja([aviso('c-1')], guardados, nombres);
  const r = aplicarResolucion({ almacen: conAlmacen([aviso('c-1')]), guardados }, filas, [{ origenes: filas[0]!.origenes, ok: true }], 'rechazar', sup);
  assert.equal(r.guardados['c-1']!.historial.length, 0);
  assert.equal(r.almacen.bandeja[0]!.estado, 'rechazado');
  const reg = r.almacen.actividad.filter((a) => a.accion === 'rechazado');
  assert.equal(reg.length, 2);
  assert.ok(reg.every((a) => a.aprobadoPor === null && a.detalle.includes('rechazado por Sam Colón')));
});

test('lo que el servidor no pudo enviar queda pendiente y se cuenta como fallido', () => {
  const filas = filasDeBandeja([aviso('c-1'), prestamista], {}, nombres);
  const r = aplicarResolucion({ almacen: conAlmacen([aviso('c-1'), prestamista]), guardados: {} }, filas, [
    { origenes: [aviso('c-1').id], ok: false }, { origenes: [prestamista.id], ok: true },
  ], 'aprobar', sup);
  assert.deepEqual(r.almacen.bandeja.map((i) => [i.clienteId, i.estado]), [['c-1', 'pendiente'], [null, 'aprobado']]);
  assert.equal(r.resueltas, 1);
  assert.equal(r.fallidas, 1);
});

test('resolver dos veces no duplica la actividad', () => {
  const filas = filasDeBandeja([prestamista], {}, nombres);
  const resueltos = [{ origenes: filas[0]!.origenes, ok: true }];
  const una = aplicarResolucion({ almacen: conAlmacen([prestamista]), guardados: {} }, filas, resueltos, 'aprobar', sup);
  const dos = aplicarResolucion({ almacen: una.almacen, guardados: una.guardados }, filas, resueltos, 'aprobar', sup);
  assert.equal(dos.almacen.actividad.length, una.almacen.actividad.length);
});

test('el informe mensual conserva quién lo preparó; si no hay dato queda null y nunca el nombre de quien aprobó', () => {
  for (const [preparadoPor, esperado] of [[ana, ana], [undefined, null]] as const) {
    const g = conInformePendiente();
    const entrada = g['c-1']!.historial[0]!;
    const guardados = { 'c-1': { ...g['c-1']!, historial: [preparadoPor === undefined ? entrada : { ...entrada, preparadoPor }] } };
    const filas = filasDeBandeja([], guardados, nombres);
    const r = aplicarResolucion({ almacen: conAlmacen([]), guardados }, filas, [{ origenes: filas[0]!.origenes, ok: true }], 'aprobar', sup);
    assert.deepEqual(r.almacen.actividad[0]!.preparadoPor, esperado);
    assert.equal(r.almacen.actividad[0]!.aprobadoPor?.usuario, 'supervisor');
  }
});

test('un ítem de la bandeja sin registro de quién lo preparó queda con preparadoPor null', () => {
  const filas = filasDeBandeja([prestamista], {}, nombres);
  const r = aplicarResolucion({ almacen: conAlmacen([prestamista]), guardados: {} }, filas, [{ origenes: filas[0]!.origenes, ok: true }], 'aprobar', sup);
  assert.equal(r.almacen.actividad[0]!.preparadoPor, null);
});

test('avisoDeResolucion concuerda en singular y en plural', () => {
  assert.equal(avisoDeResolucion('aprobar', 1), '1 mensaje aprobado y enviado (simulado).');
  assert.equal(avisoDeResolucion('aprobar', 6), '6 mensajes aprobados y enviados (simulado).');
  assert.equal(avisoDeResolucion('rechazar', 1), '1 mensaje rechazado.');
  assert.equal(avisoDeResolucion('rechazar', 2), '2 mensajes rechazados.');
});
