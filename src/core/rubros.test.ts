import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearProviders } from '../providers/index.ts';
import { sumarDias } from '../domain/fechas.ts';
import type { Rubro } from '../domain/types.ts';
import type { Estado } from './alertas.ts';
import { construirCartera, ordenarCartera, type FilaCartera } from './cartera.ts';
import {
  comerciosDeRubro, esRubro, etiquetaOrden, ordenDesdeTexto, resumirRubros, RUBROS, siguienteOrden, totalesCartera,
} from './rubros.ts';

const fila = (clienteId: string, nombre: string, rubro: Rubro, estado: Estado, cobertura: number): FilaCartera => ({
  clienteId, nombre, rubro, ventas30d: 0, variacion30d: null, cobertura, estado, alertas: [], montoPrestamo: 0, proximoPago: null,
});

test('RUBROS y esRubro: validan el rubro que llega por la URL', () => {
  assert.deepEqual([...RUBROS].sort(), ['ganaderia', 'lavadero', 'restaurante', 'salon']);
  assert.equal(esRubro('salon'), true);
  assert.equal(esRubro('panaderia'), false);
  assert.equal(esRubro(undefined), false);
});

test('el orden del botón: alfabético, mejor a peor, peor a mejor, y vuelta; un valor raro cae en alfabético', () => {
  assert.equal(siguienteOrden('alfabetico'), 'mejor');
  assert.equal(siguienteOrden('mejor'), 'peor');
  assert.equal(siguienteOrden('peor'), 'alfabetico');
  assert.equal(ordenDesdeTexto('peor'), 'peor');
  assert.equal(ordenDesdeTexto('mejor'), 'mejor');
  assert.equal(ordenDesdeTexto('cualquier cosa'), 'alfabetico');
  assert.equal(ordenDesdeTexto(undefined), 'alfabetico');
  assert.deepEqual(['alfabetico', 'mejor', 'peor'].map((o) => etiquetaOrden(ordenDesdeTexto(o))), ['Alfabético', 'Mejor a peor', 'Peor a mejor']);
});

test('resumirRubros: un resumen por rubro, en orden alfabético de su nombre, con los conteos por estado', () => {
  const filas = [
    fila('a', 'A', 'salon', 'riesgo', 1), fila('b', 'B', 'salon', 'ok', 5), fila('c', 'C', 'ganaderia', 'atencion', 2),
    fila('d', 'D', 'salon', 'atencion', 2), fila('e', 'E', 'ganaderia', 'ok', 9),
  ];
  assert.deepEqual(resumirRubros(filas), [
    { rubro: 'ganaderia', comercios: 2, riesgo: 0, atencion: 1, ok: 1 },
    { rubro: 'salon', comercios: 3, riesgo: 1, atencion: 1, ok: 1 },
  ]);
  assert.deepEqual(resumirRubros([]), []);
});

test('comerciosDeRubro: solo los del rubro; alfabético ignora los acentos y desempata por id', () => {
  const filas = [
    fila('1', 'Salón Luna', 'salon', 'ok', 1), fila('2', 'Barbería El Jefe', 'salon', 'ok', 1),
    fila('3', 'Estética Marisol', 'salon', 'ok', 1), fila('4', 'Lavadero X', 'lavadero', 'ok', 1),
    fila('6', 'Salón Luna', 'salon', 'ok', 1),
  ];
  assert.deepEqual(comerciosDeRubro(filas, 'salon', 'alfabetico').map((f) => f.clienteId), ['2', '3', '1', '6']);
});

test('peor a mejor es el orden de la cartera (D12) y mejor a peor es exactamente el inverso', () => {
  const filas = [
    fila('a', 'A', 'salon', 'ok', 10), fila('b', 'B', 'salon', 'riesgo', 4), fila('c', 'C', 'salon', 'ok', 5),
    fila('d', 'D', 'salon', 'atencion', 2), fila('e', 'E', 'salon', 'riesgo', 1),
  ];
  const peor = comerciosDeRubro(filas, 'salon', 'peor').map((f) => f.clienteId);
  assert.deepEqual(peor, ['e', 'b', 'd', 'c', 'a']); // riesgo (cobertura 1, 4), atención, ok (5, 10)
  assert.deepEqual(peor, ordenarCartera(filas).map((f) => f.clienteId));
  assert.deepEqual(comerciosDeRubro(filas, 'salon', 'mejor').map((f) => f.clienteId), [...peor].reverse());
});

test('ordenar no muta la entrada', () => {
  const filas = [fila('b', 'B', 'salon', 'ok', 1), fila('a', 'A', 'salon', 'riesgo', 1)];
  const copia = structuredClone(filas);
  comerciosDeRubro(filas, 'salon', 'peor');
  comerciosDeRubro(filas, 'salon', 'alfabetico');
  assert.deepEqual(filas, copia);
});

// ---------- Mock ----------

async function carteraMock(): Promise<FilaCartera[]> {
  const p = crearProviders('mock');
  const hasta = p.fechaCorte();
  const rango = { desde: sumarDias(hasta, -119), hasta };
  const datos = await Promise.all(
    (await p.clientes.listar()).map(async (cliente) => ({
      cliente, rango,
      ventas: await p.ventas.ventas(cliente.id, rango),
      depositos: await p.banco.depositos(cliente.id, rango),
      pagos: await p.pagos.pagos(cliente.id, { desde: cliente.prestamo.fechaInicio, hasta }),
    })),
  );
  return construirCartera(datos);
}

test('mock D28: cuatro rubros en orden alfabético, 4 comercios cada uno, con los conteos de los casos diseñados', async () => {
  assert.deepEqual(resumirRubros(await carteraMock()), [
    { rubro: 'ganaderia', comercios: 4, riesgo: 1, atencion: 1, ok: 2 },
    { rubro: 'lavadero', comercios: 4, riesgo: 1, atencion: 1, ok: 2 },
    { rubro: 'restaurante', comercios: 4, riesgo: 2, atencion: 0, ok: 2 },
    { rubro: 'salon', comercios: 4, riesgo: 1, atencion: 1, ok: 2 },
  ]);
});

test('mock D28: los tres órdenes de los lavaderos', async () => {
  const filas = await carteraMock();
  const ids = (o: 'alfabetico' | 'mejor' | 'peor') => comerciosDeRubro(filas, 'lavadero', o).map((f) => f.clienteId);
  assert.deepEqual(ids('alfabetico'), ['c-lavadero-2', 'c-lavadero', 'c-lavadero-4', 'c-lavadero-3']); // AutoSpa, Burbujas, El Brillo, Express
  const peor = comerciosDeRubro(filas, 'lavadero', 'peor');
  assert.deepEqual(peor.slice(0, 2).map((f) => [f.clienteId, f.estado]), [['c-lavadero-4', 'riesgo'], ['c-lavadero-3', 'atencion']]);
  assert.deepEqual(ids('mejor'), [...ids('peor')].reverse());
});

test('mock D28: cada fila trae el monto del préstamo y el próximo pago', async () => {
  const filas = await carteraMock();
  const ganaderia = filas.find((f) => f.clienteId === 'c-ganaderia')!;
  assert.equal(ganaderia.montoPrestamo, 4_000_000);
  assert.equal(ganaderia.proximoPago, '2026-12-14'); // 06-01 + 7 × 28
  assert.equal(filas.find((f) => f.clienteId === 'c-ganaderia-4')!.proximoPago, null); // saldado
});

test('totalesCartera: comercios y conteo por estado de toda la cartera', async () => {
  const filas = [fila('a', 'A', 'salon', 'riesgo', 1), fila('b', 'B', 'salon', 'ok', 5), fila('c', 'C', 'ganaderia', 'atencion', 2)];
  assert.deepEqual(totalesCartera(filas), { comercios: 3, riesgo: 1, atencion: 1, ok: 1 });
  assert.deepEqual(totalesCartera([]), { comercios: 0, riesgo: 0, atencion: 0, ok: 0 });
  // Los totales son la suma de los rubros.
  const resumenes = resumirRubros(await carteraMock());
  const suma = (k: 'comercios' | 'riesgo' | 'atencion' | 'ok') => resumenes.reduce((s, r) => s + r[k], 0);
  assert.deepEqual(totalesCartera(await carteraMock()), { comercios: suma('comercios'), riesgo: suma('riesgo'), atencion: suma('atencion'), ok: suma('ok') });
  assert.deepEqual(totalesCartera(await carteraMock()), { comercios: 16, riesgo: 5, atencion: 3, ok: 8 });
});
