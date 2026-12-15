import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearProviders } from '../providers/index.ts';
import { sumarDias } from '../domain/fechas.ts';
import type { Rubro } from '../domain/types.ts';
import type { Estado } from './alertas.ts';
import { construirCartera, ordenarCartera, type FilaCartera } from './cartera.ts';
import {
  esRubro, etiquetaOrden, ordenDesdeTexto, proporcion, RUBROS, totalesCartera,
} from './rubros.ts';
import { comerciosDeSector, resumirSectores } from './sectores.ts';

const fila = (clienteId: string, nombre: string, rubro: Rubro, estado: Estado, cobertura: number): FilaCartera => ({
  clienteId, nombre, rubro, ventas30d: 0, variacion30d: null, cobertura, estado, alertas: [], montoPrestamo: 0, saldo: 0, fraccionPagada: 0, candidatoRenovar: false, proximoPago: null, cobradoMes: 0, cuotasAtrasadas: 0, montoProximoPago: 0, aceptaCripto: false,
});

test('RUBROS y esRubro: validan el rubro que llega por la URL', () => {
  assert.deepEqual([...RUBROS].sort(), [
    'autos', 'clinica', 'colmado', 'consultorio', 'farmacia', 'ferreteria', 'ganaderia', 'hotel', 'laboratorio', 'lavadero', 'libreria', 'minimercado', 'optica', 'parador', 'restaurante', 'ropa', 'salon', 'tours',
  ]);
  assert.equal(esRubro('salon'), true);
  assert.equal(esRubro('panaderia'), false);
  assert.equal(esRubro(undefined), false);
});

test('el orden: alfabético, mejor a peor, peor a mejor; un valor raro cae en alfabético', () => {
  assert.equal(ordenDesdeTexto('peor'), 'peor');
  assert.equal(ordenDesdeTexto('mejor'), 'mejor');
  assert.equal(ordenDesdeTexto('cualquier cosa'), 'alfabetico');
  assert.equal(ordenDesdeTexto(undefined), 'alfabetico');
  assert.deepEqual(['alfabetico', 'mejor', 'peor'].map((o) => etiquetaOrden(ordenDesdeTexto(o))), ['Alfabético', 'Mejor a peor', 'Peor a mejor']);
});

test('comerciosDeSector: solo los del sector; alfabético ignora los acentos y desempata por id', () => {
  const filas = [
    fila('1', 'Salón Luna', 'salon', 'ok', 1), fila('2', 'Barbería El Jefe', 'salon', 'ok', 1),
    fila('3', 'Estética Marisol', 'salon', 'ok', 1), fila('4', 'Fonda X', 'restaurante', 'ok', 1),
    fila('6', 'Salón Luna', 'salon', 'ok', 1),
  ];
  assert.deepEqual(comerciosDeSector(filas, 'servicios', null, 'alfabetico').map((f) => f.clienteId), ['2', '3', '1', '6']);
});

test('peor a mejor es el orden de la cartera (D12) y mejor a peor es exactamente el inverso', () => {
  const filas = [
    fila('a', 'A', 'salon', 'ok', 10), fila('b', 'B', 'salon', 'riesgo', 4), fila('c', 'C', 'salon', 'ok', 5),
    fila('d', 'D', 'salon', 'atencion', 2), fila('e', 'E', 'salon', 'riesgo', 1),
  ];
  const peor = comerciosDeSector(filas, 'servicios', null, 'peor').map((f) => f.clienteId);
  assert.deepEqual(peor, ['e', 'b', 'd', 'c', 'a']); // riesgo (cobertura 1, 4), atención, ok (5, 10)
  assert.deepEqual(peor, ordenarCartera(filas).map((f) => f.clienteId));
  assert.deepEqual(comerciosDeSector(filas, 'servicios', null, 'mejor').map((f) => f.clienteId), [...peor].reverse());
});

test('ordenar no muta la entrada', () => {
  const filas = [fila('b', 'B', 'salon', 'ok', 1), fila('a', 'A', 'salon', 'riesgo', 1)];
  const copia = structuredClone(filas);
  comerciosDeSector(filas, 'servicios', null, 'peor');
  comerciosDeSector(filas, 'servicios', null, 'alfabetico');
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
      transferencias: await p.billetera.transferencias(cliente.id, rango),
    })),
  );
  return construirCartera(datos);
}

test('mock D28, D86: seis sectores en orden alfabético con los conteos de los casos diseñados', async () => {
  const conteos = resumirSectores(await carteraMock()).map(({ sector, comercios, riesgo, atencion, ok, candidatos }) => ({ sector, comercios, riesgo, atencion, ok, candidatos }));
  assert.deepEqual(conteos, [
    { sector: 'agropecuario', comercios: 5, riesgo: 1, atencion: 1, ok: 3, candidatos: 1 },
    { sector: 'minorista', comercios: 4, riesgo: 1, atencion: 1, ok: 2, candidatos: 1 }, // D86: un Estable, un Atención, un Riesgo y un candidato
    { sector: 'gastronomia', comercios: 5, riesgo: 3, atencion: 0, ok: 2, candidatos: 1 }, // D84: Mar y Sol, con el faltante cripto
    { sector: 'salud', comercios: 4, riesgo: 1, atencion: 1, ok: 2, candidatos: 1 },
    { sector: 'servicios', comercios: 10, riesgo: 2, atencion: 2, ok: 6, candidatos: 1 },
    { sector: 'turismo', comercios: 4, riesgo: 1, atencion: 1, ok: 2, candidatos: 1 },
  ]);
});

test('mock D28: los tres órdenes de los lavaderos', async () => {
  const filas = await carteraMock();
  const ids = (o: 'alfabetico' | 'mejor' | 'peor') => comerciosDeSector(filas, 'servicios', 'lavadero', o).map((f) => f.clienteId);
  assert.deepEqual(ids('alfabetico'), ['c-lavadero-2', 'c-lavadero', 'c-lavadero-4', 'c-lavadero-3', 'c-lavadero-5']); // AutoSpa, Burbujas, El Brillo, Express
  const peor = comerciosDeSector(filas, 'servicios', 'lavadero', 'peor');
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
  // Los totales son la suma de los sectores.
  const resumenes = resumirSectores(await carteraMock());
  const suma = (k: 'comercios' | 'riesgo' | 'atencion' | 'ok') => resumenes.reduce((s, r) => s + r[k], 0);
  assert.deepEqual(totalesCartera(await carteraMock()), { comercios: suma('comercios'), riesgo: suma('riesgo'), atencion: suma('atencion'), ok: suma('ok') });
  assert.deepEqual(totalesCartera(await carteraMock()), { comercios: 32, riesgo: 9, atencion: 6, ok: 17 });
});

test('proporcion: parte de un total entre 0 y 1; sin total es 0', () => {
  assert.equal(proporcion(1, 4), 0.25);
  assert.equal(proporcion(4, 4), 1);
  assert.equal(proporcion(0, 4), 0);
  assert.equal(proporcion(3, 0), 0);
  assert.equal(proporcion(9, 4), 1);
});
