import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Rubro } from '../domain/types.ts';
import type { Estado } from './alertas.ts';
import type { FilaCartera } from './cartera.ts';
import { RUBROS } from './rubros.ts';
import {
  comerciosDeSector, esSector, etiquetaSector, resumirSectores, sectorDeRubro, SECTORES, subrubrosDeSector, subrubroDesdeTexto,
} from './sectores.ts';

const fila = (clienteId: string, nombre: string, rubro: Rubro, estado: Estado, cobertura: number): FilaCartera => ({
  clienteId, nombre, rubro, ventas30d: 0, variacion30d: null, cobertura, estado, alertas: [], montoPrestamo: 0, proximoPago: null,
});

test('mapa subrubro → sector: ganadería agropecuario, restaurante gastronomía, lavadero y salón servicios', () => {
  assert.equal(sectorDeRubro('ganaderia'), 'agropecuario');
  assert.equal(sectorDeRubro('restaurante'), 'gastronomia');
  assert.equal(sectorDeRubro('lavadero'), 'servicios');
  assert.equal(sectorDeRubro('salon'), 'servicios');
});

test('todo subrubro tiene sector y los subrubros de cada sector lo recorren sin repetir', () => {
  const todos = SECTORES.flatMap((s) => subrubrosDeSector(s));
  assert.deepEqual([...todos].sort(), [...RUBROS].sort());
  assert.deepEqual(subrubrosDeSector('servicios'), ['lavadero', 'salon']);
});

test('SECTORES, esSector y etiquetaSector: validan la URL y dan el nombre', () => {
  assert.deepEqual([...SECTORES], ['agropecuario', 'gastronomia', 'servicios']);
  assert.equal(esSector('servicios'), true);
  assert.equal(esSector('ganaderia'), false);
  assert.equal(esSector(undefined), false);
  assert.deepEqual(SECTORES.map(etiquetaSector), ['Agropecuario', 'Gastronomía', 'Servicios']);
});

test('subrubroDesdeTexto: solo vale un subrubro de ese sector; lo demás es "todos" (null)', () => {
  assert.equal(subrubroDesdeTexto('salon', 'servicios'), 'salon');
  assert.equal(subrubroDesdeTexto('ganaderia', 'servicios'), null);
  assert.equal(subrubroDesdeTexto('nada', 'servicios'), null);
  assert.equal(subrubroDesdeTexto(undefined, 'servicios'), null);
});

test('resumirSectores: un resumen por sector con comercios, en orden alfabético, sumando sus subrubros', () => {
  const filas = [
    fila('a', 'A', 'salon', 'riesgo', 1), fila('b', 'B', 'lavadero', 'ok', 5), fila('c', 'C', 'ganaderia', 'atencion', 2),
    fila('d', 'D', 'salon', 'atencion', 2), fila('e', 'E', 'lavadero', 'ok', 9),
  ];
  assert.deepEqual(resumirSectores(filas), [
    { sector: 'agropecuario', comercios: 1, riesgo: 0, atencion: 1, ok: 0 },
    { sector: 'servicios', comercios: 4, riesgo: 1, atencion: 1, ok: 2 },
  ]);
  assert.deepEqual(resumirSectores([]), []);
});

test('comerciosDeSector: todos los del sector o solo el subrubro; el orden se mantiene', () => {
  const filas = [
    fila('1', 'Salón Luna', 'salon', 'ok', 1), fila('2', 'Barbería', 'salon', 'ok', 1), fila('3', 'Lavadero X', 'lavadero', 'riesgo', 1),
    fila('4', 'Fonda', 'restaurante', 'ok', 1),
  ];
  assert.deepEqual(comerciosDeSector(filas, 'servicios', null, 'alfabetico').map((f) => f.clienteId), ['2', '3', '1']);
  assert.deepEqual(comerciosDeSector(filas, 'servicios', 'salon', 'alfabetico').map((f) => f.clienteId), ['2', '1']);
  assert.deepEqual(comerciosDeSector(filas, 'servicios', null, 'peor').map((f) => f.clienteId)[0], '3');
  assert.deepEqual(comerciosDeSector(filas, 'gastronomia', 'salon', 'peor'), []);
});
