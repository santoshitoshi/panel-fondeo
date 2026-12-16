import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { AgenteId } from './agentes.ts';
import { conteoPorFiltro, filtrarFilas, FILTROS_BANDEJA, recortarFilas, textoAprobarFiltradas } from './filtrosBandeja.ts';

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

test('el botón de aprobar dice cuántos y de qué filtro', () => {
  assert.equal(textoAprobarFiltradas('todos', 12), 'Aprobar todos (12)');
  assert.equal(textoAprobarFiltradas('cobranza', 5), 'Aprobar 5 de Cobranza');
  assert.equal(textoAprobarFiltradas('informe_cliente', 1), 'Aprobar 1 de Informe mensual');
});
