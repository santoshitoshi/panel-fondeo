import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { AgenteId } from './agentes.ts';
import type { ItemBandeja, ParteMensaje } from './bandeja.ts';
import { filasDeBandeja } from './resolucionBandeja.ts';
import { conteoPorFiltro, filtrarFilas, FILTROS_BANDEJA, recortarFilas, resumenDeAprobacion, textoBotonAprobar, textoConfirmacion } from './filtrosBandeja.ts';

const fila = (clave: string, ...agentes: AgenteId[]) => ({ clave, agentes });
const filas = [fila('a', 'informe_cliente'), fila('b', 'informe_cliente', 'cobranza'), fila('c', 'cobranza'), fila('d', 'informe_prestamista')];
const claves = (f: readonly { clave: string }[]) => f.map((x) => x.clave);

test('los filtros son Todos, Informe mensual, Cobranza y Prestamista, en ese orden', () => {
  assert.deepEqual(FILTROS_BANDEJA.map((f) => f.etiqueta), ['Todos', 'Informe mensual', 'Cobranza', 'Prestamista']);
});

test('filtrar por agente: un mensaje combinado aparece en los dos agentes que lo forman', () => {
  assert.deepEqual(claves(filtrarFilas(filas, 'todos')), ['a', 'b', 'c', 'd']);
  assert.deepEqual(claves(filtrarFilas(filas, 'informe_cliente')), ['a', 'b']);
  assert.deepEqual(claves(filtrarFilas(filas, 'cobranza')), ['b', 'c']);
  assert.deepEqual(claves(filtrarFilas(filas, 'informe_prestamista')), ['d']);
});

test('el conteo de cada filtro es lo que ese filtro muestra', () => {
  assert.deepEqual(conteoPorFiltro(filas), { todos: 4, informe_cliente: 2, cobranza: 2, informe_prestamista: 1 });
});

test('recortarFilas: las primeras 8 y cuántas faltan; desplegada, todas', () => {
  const muchas = Array.from({ length: 11 }, (_, i) => i);
  assert.deepEqual(recortarFilas(muchas, false), { visibles: [0, 1, 2, 3, 4, 5, 6, 7], ocultas: 3 });
  assert.deepEqual(recortarFilas(muchas, true), { visibles: muchas, ocultas: 0 });
  assert.deepEqual(recortarFilas(muchas.slice(0, 8), false).ocultas, 0);
});

const item = (agente: AgenteId, parte: ParteMensaje, clienteId: string | null): ItemBandeja => ({
  id: `${agente}:${clienteId ?? 'x'}`, agente, clienteId, fecha: '2026-12-13', canal: 'email', partes: [parte],
  mes: parte === 'informe_mensual' ? '2026-11' : null, titulo: clienteId ?? 'Prestamista', resumen: parte, estado: 'pendiente',
});
const mensuales = ['a', 'b', 'c'].map((c) => item('informe_cliente', 'informe_mensual', c));
const bandeja = filasDeBandeja([...mensuales, item('cobranza', 'firme', 'a'), item('cobranza', 'recordatorio', 'b'), item('informe_prestamista', 'informe_prestamista', null)], {}, {});

test('un mensaje combinado es UNA fila con sus dos partes y aparece en los dos filtros', () => {
  const deA = bandeja.filter((f) => f.clienteId === 'a');
  assert.equal(deA.length, 1);
  assert.deepEqual(deA[0]!.partes, ['informe_mensual', 'firme']);
  assert.ok(filtrarFilas(bandeja, 'cobranza').includes(deA[0]!));
  assert.ok(filtrarFilas(bandeja, 'informe_cliente').includes(deA[0]!));
});

test('resumen de una aprobación en lote: mensajes, clientes, internos y contenidos', () => {
  assert.deepEqual(resumenDeAprobacion(filtrarFilas(bandeja, 'cobranza')), {
    mensajes: 2, clientes: 2, internos: 0,
    contenidos: [{ parte: 'informe_mensual', cantidad: 2 }, { parte: 'recordatorio', cantidad: 1 }, { parte: 'firme', cantidad: 1 }],
  });
  const todo = resumenDeAprobacion(bandeja);
  assert.deepEqual([todo.mensajes, todo.clientes, todo.internos], [4, 3, 1]);
});

test('el botón cuenta mensajes y aclara lo que va además de lo filtrado', () => {
  const boton = (filtro: Parameters<typeof textoBotonAprobar>[0]) => textoBotonAprobar(filtro, resumenDeAprobacion(filtrarFilas(bandeja, filtro)));
  assert.equal(boton('cobranza'), 'Aprobar 2 mensajes (incluyen 2 informes mensuales)');
  assert.equal(boton('informe_cliente'), 'Aprobar 3 mensajes (incluyen 2 avisos de cobranza)');
  assert.equal(boton('informe_prestamista'), 'Aprobar 1 mensaje');
  assert.equal(boton('todos'), 'Aprobar 4 mensajes (incluyen 3 informes mensuales, 2 avisos de cobranza y 1 informe al prestamista)');
  const uno = bandeja.filter((f) => f.clienteId === 'a');
  assert.equal(textoBotonAprobar('cobranza', resumenDeAprobacion(uno)), 'Aprobar 1 mensaje (incluye 1 informe mensual)');
});

test('la confirmación dice cuántos mensajes, a cuántos clientes y qué contenido', () => {
  assert.deepEqual(textoConfirmacion(resumenDeAprobacion(bandeja)), {
    titulo: '¿Aprobar 4 mensajes?',
    destino: '3 mensajes a 3 clientes y 1 correo interno al prestamista.',
    contenidos: ['3 informes mensuales', '1 recordatorio de cuota', '1 aviso firme', '1 informe al prestamista'],
  });
  assert.equal(textoConfirmacion(resumenDeAprobacion(filtrarFilas(bandeja, 'cobranza'))).destino, '2 mensajes a 2 clientes.');
  assert.equal(textoConfirmacion(resumenDeAprobacion(filtrarFilas(bandeja, 'informe_prestamista'))).destino, '1 correo interno al prestamista.');
});
