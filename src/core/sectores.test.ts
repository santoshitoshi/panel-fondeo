import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Rubro } from '../domain/types.ts';
import type { Estado } from './alertas.ts';
import type { FilaCartera } from './cartera.ts';
import { RUBROS } from './rubros.ts';
import {
  comerciosDeSector, esSector, etiquetaSector, kpisDeSector, resumirSectores, sectorDeRubro, SECTORES, subrubrosConComercios, subrubrosDeSector, subrubroDesdeTexto,
} from './sectores.ts';

const fila = (clienteId: string, nombre: string, rubro: Rubro, estado: Estado, cobertura: number): FilaCartera => ({
  clienteId, nombre, rubro, ventas30d: 0, variacion30d: null, cobertura, estado, alertas: [], montoPrestamo: 0, saldo: 0, fraccionPagada: 0, candidatoRenovar: false, proximoPago: null, cobradoMes: 0, cuotasAtrasadas: 0, montoProximoPago: 0, aceptaCripto: false,
});

test('D86, D98: los subrubros van a Comercio y servicios, Salud y Turismo y hospedaje', () => {
  for (const r of ['colmado', 'minimercado', 'ferreteria', 'ropa', 'libreria'] as const) assert.equal(sectorDeRubro(r), 'comercio-y-servicios', r);
  for (const r of ['farmacia', 'clinica', 'consultorio', 'laboratorio', 'optica'] as const) assert.equal(sectorDeRubro(r), 'salud', r);
  for (const r of ['hotel', 'parador', 'tours', 'autos'] as const) assert.equal(sectorDeRubro(r), 'turismo', r);
  assert.deepEqual(subrubrosDeSector('comercio-y-servicios'), ['lavadero', 'salon', 'colmado', 'minimercado', 'ferreteria', 'ropa', 'libreria']);
  assert.deepEqual(subrubrosDeSector('turismo'), ['hotel', 'parador', 'tours', 'autos']);
});

test('mapa subrubro → sector: ganadería agropecuario, restaurante gastronomía, lavadero y salón comercio y servicios', () => {
  assert.equal(sectorDeRubro('ganaderia'), 'agropecuario');
  assert.equal(sectorDeRubro('restaurante'), 'gastronomia');
  assert.equal(sectorDeRubro('lavadero'), 'comercio-y-servicios');
  assert.equal(sectorDeRubro('salon'), 'comercio-y-servicios');
});

test('todo subrubro tiene sector y los subrubros de cada sector lo recorren sin repetir', () => {
  const todos = SECTORES.flatMap((s) => subrubrosDeSector(s));
  assert.deepEqual([...todos].sort(), [...RUBROS].sort());
});

test('D86: los chips de un sector son solo los subrubros que tienen comercios', () => {
  const filas = [fila('1', 'A', 'colmado', 'ok', 1), fila('2', 'B', 'ropa', 'ok', 1), fila('3', 'C', 'ropa', 'riesgo', 1), fila('4', 'D', 'farmacia', 'ok', 1)];
  assert.deepEqual(subrubrosConComercios(filas, 'comercio-y-servicios'), ['colmado', 'ropa']); // en el orden de RUBROS; sin minimercado, ferretería ni librería
  assert.deepEqual(subrubrosConComercios(filas, 'salud'), ['farmacia']);
  assert.deepEqual(subrubrosConComercios(filas, 'turismo'), []);
});

test('SECTORES, esSector y etiquetaSector: validan la URL y dan el nombre', () => {
  assert.deepEqual([...SECTORES], ['agropecuario', 'comercio-y-servicios', 'gastronomia', 'salud', 'turismo']);
  assert.equal(esSector('comercio-y-servicios'), true);
  assert.equal(esSector('minorista'), false);
  assert.equal(esSector('servicios'), false);
  assert.equal(esSector('ganaderia'), false);
  assert.equal(esSector(undefined), false);
  assert.deepEqual(SECTORES.map(etiquetaSector), ['Agropecuario', 'Comercio y servicios', 'Gastronomía', 'Salud', 'Turismo y hospedaje']);
  assert.equal(esSector('turismo'), true);
  assert.equal(esSector('hotel'), false);
});

test('subrubroDesdeTexto: solo vale un subrubro de ese sector; lo demás es "todos" (null)', () => {
  assert.equal(subrubroDesdeTexto('salon', 'comercio-y-servicios'), 'salon');
  assert.equal(subrubroDesdeTexto('ganaderia', 'comercio-y-servicios'), null);
  assert.equal(subrubroDesdeTexto('nada', 'comercio-y-servicios'), null);
  assert.equal(subrubroDesdeTexto(undefined, 'comercio-y-servicios'), null);
});

test('resumirSectores: un resumen por sector con comercios, en orden alfabético, sumando sus subrubros', () => {
  const filas = [
    fila('a', 'A', 'salon', 'riesgo', 1), fila('b', 'B', 'lavadero', 'ok', 5), fila('c', 'C', 'ganaderia', 'atencion', 2),
    fila('d', 'D', 'salon', 'atencion', 2), fila('e', 'E', 'lavadero', 'ok', 9),
  ];
  assert.deepEqual(resumirSectores(filas), [
    { sector: 'agropecuario', comercios: 1, riesgo: 0, atencion: 1, ok: 0, montoPrestado: 0, saldoPorCobrar: 0, candidatos: 0 },
    { sector: 'comercio-y-servicios', comercios: 4, riesgo: 1, atencion: 1, ok: 2, montoPrestado: 0, saldoPorCobrar: 0, candidatos: 0 },
  ]);
  assert.deepEqual(resumirSectores([]), []);
});

test('comerciosDeSector: todos los del sector o solo el subrubro; el orden se mantiene', () => {
  const filas = [
    fila('1', 'Salón Luna', 'salon', 'ok', 1), fila('2', 'Barbería', 'salon', 'ok', 1), fila('3', 'Lavadero X', 'lavadero', 'riesgo', 1),
    fila('4', 'Fonda', 'restaurante', 'ok', 1),
  ];
  assert.deepEqual(comerciosDeSector(filas, 'comercio-y-servicios', null, 'alfabetico').map((f) => f.clienteId), ['2', '3', '1']);
  assert.deepEqual(comerciosDeSector(filas, 'comercio-y-servicios', 'salon', 'alfabetico').map((f) => f.clienteId), ['2', '1']);
  assert.deepEqual(comerciosDeSector(filas, 'comercio-y-servicios', null, 'peor').map((f) => f.clienteId)[0], '3');
  assert.deepEqual(comerciosDeSector(filas, 'gastronomia', 'salon', 'peor'), []);
});

test('kpisDeSector: comercios, prestado, saldo, riesgo y candidatos a renovar del sector entero (D57)', () => {
  const con = (f: FilaCartera, extra: Partial<FilaCartera>): FilaCartera => ({ ...f, ...extra });
  const filas = [
    con(fila('1', 'Salón', 'salon', 'riesgo', 1), { montoPrestamo: 1_000_00, saldo: 400_00 }),
    con(fila('2', 'Lavadero', 'lavadero', 'ok', 5), { montoPrestamo: 2_000_00, saldo: 500_00, candidatoRenovar: true }),
    con(fila('3', 'Otro lavadero', 'lavadero', 'atencion', 2), { montoPrestamo: 500_00, saldo: 0 }),
    con(fila('4', 'Fonda', 'restaurante', 'riesgo', 1), { montoPrestamo: 9_999_00, saldo: 9_999_00, candidatoRenovar: true }), // otro sector: no cuenta
  ];
  assert.deepEqual(kpisDeSector(filas, 'comercio-y-servicios'), { comercios: 3, montoPrestado: 3_500_00, saldoPorCobrar: 900_00, enRiesgo: 1, candidatos: 1 });
  assert.deepEqual(kpisDeSector(filas, 'agropecuario'), { comercios: 0, montoPrestado: 0, saldoPorCobrar: 0, enRiesgo: 0, candidatos: 0 });
});

test('resumirSectores: monto prestado, saldo por cobrar y candidatos a renovar del sector (Inicio)', () => {
  const con = (f: FilaCartera, extra: Partial<FilaCartera>): FilaCartera => ({ ...f, ...extra });
  const filas = [
    con(fila('1', 'Salón', 'salon', 'riesgo', 1), { montoPrestamo: 1_000_00, saldo: 400_00 }),
    con(fila('2', 'Lavadero', 'lavadero', 'ok', 5), { montoPrestamo: 2_000_00, saldo: 500_00, candidatoRenovar: true }),
    con(fila('4', 'Fonda', 'restaurante', 'ok', 1), { montoPrestamo: 700_00, saldo: 100_00, candidatoRenovar: true }),
  ];
  const r = resumirSectores(filas);
  assert.deepEqual(r.map((s) => [s.sector, s.montoPrestado, s.saldoPorCobrar, s.candidatos]), [
    ['comercio-y-servicios', 3_000_00, 900_00, 1], ['gastronomia', 700_00, 100_00, 1],
  ]);
});
