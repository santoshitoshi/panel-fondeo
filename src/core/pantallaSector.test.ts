import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Rubro } from '../domain/types.ts';
import type { Alerta, Estado } from './alertas.ts';
import type { FilaCartera } from './cartera.ts';
import {
  coincideNombre, consultaSector, detalleKpisSector, leerBusqueda, saldosDeSector, textoCandidatos, textoEstados, textoMotivo, textoPromedio, ventasDiarias,
} from './pantallaSector.ts';

const alerta = (tipo: Alerta['tipo'], severidad: 'atencion' | 'riesgo') => ({ tipo, severidad }) as unknown as Alerta;
const fila = (clienteId: string, nombre: string, rubro: Rubro, estado: Estado, extra: Partial<FilaCartera> = {}): FilaCartera => ({
  clienteId, nombre, rubro, ventas30d: 0, variacion30d: null, cobertura: 1, estado, alertas: [], montoPrestamo: 0, saldo: 0, fraccionPagada: 0, candidatoRenovar: false, proximoPago: null, cobradoMes: 0, cuotasAtrasadas: 0, montoProximoPago: 0, aceptaCripto: false, ...extra,
});

test('detalleKpisSector: cuenta estados, promedia lo prestado y nombra los candidatos, solo del sector', () => {
  const d = detalleKpisSector([
    fila('1', 'Zeta', 'salon', 'riesgo', { montoPrestamo: 100_001 }),
    fila('2', 'Beta', 'salon', 'atencion', { montoPrestamo: 200_000, candidatoRenovar: true }),
    fila('3', 'Álamo', 'lavadero', 'ok', { montoPrestamo: 300_000, candidatoRenovar: true }),
    fila('4', 'Otro', 'hotel', 'riesgo', { montoPrestamo: 900_000, candidatoRenovar: true }),
  ], 'comercio-y-servicios');
  assert.equal(d.riesgo, 1);
  assert.equal(d.atencion, 1);
  assert.equal(d.promedioPrestado, 200_000); // centavos enteros
  assert.deepEqual(d.candidatos, ['Álamo', 'Beta']);
});

test('detalleKpisSector: sector sin comercios', () => {
  assert.deepEqual(detalleKpisSector([], 'salud'), { riesgo: 0, atencion: 0, promedioPrestado: 0, motivoPrincipal: null, candidatos: [] });
});

test('motivo principal: la alerta de Riesgo que más se repite; empate, el orden de las reglas', () => {
  const de = (...filas: FilaCartera[]) => detalleKpisSector(filas, 'comercio-y-servicios').motivoPrincipal;
  assert.equal(de(
    fila('1', 'A', 'salon', 'riesgo', { alertas: [alerta('conciliacion', 'riesgo')] }),
    fila('2', 'B', 'salon', 'riesgo', { alertas: [alerta('pagos_atrasados', 'riesgo'), alerta('conciliacion', 'riesgo')] }),
  ), 'conciliacion');
  assert.equal(de(
    fila('1', 'A', 'salon', 'riesgo', { alertas: [alerta('pagos_atrasados', 'riesgo')] }),
    fila('2', 'B', 'salon', 'riesgo', { alertas: [alerta('caida_ventas', 'riesgo')] }),
  ), 'caida_ventas');
  // Las de Atención no explican un Riesgo.
  assert.equal(de(fila('1', 'A', 'salon', 'atencion', { alertas: [alerta('cobertura_baja', 'atencion')] })), null);
});

test('textos de las KPI del sector', () => {
  assert.equal(textoEstados(2, 1), '2 en Riesgo · 1 en Atención');
  assert.equal(textoPromedio(1_250_000, 4), 'Promedio $12,500.00 por comercio');
  assert.equal(textoPromedio(0, 0), 'Sin préstamos');
  assert.equal(textoMotivo('conciliacion'), 'Motivo principal: Diferencia en conciliación');
  assert.equal(textoMotivo(null), 'Ningún comercio en Riesgo');
  assert.equal(textoCandidatos([]), 'Ninguno por ahora');
  assert.equal(textoCandidatos(['Ana']), 'Ana');
  assert.equal(textoCandidatos(['Ana', 'Beto']), 'Ana y Beto');
  assert.equal(textoCandidatos(['Ana', 'Beto', 'Caro', 'Dani']), 'Ana, Beto y 2 más');
});

test('saldosDeSector: saldo al cierre de cada semana de los préstamos del sector; el último es el del corte', () => {
  const comercio = (rubro: Rubro, total: number, pagos: [string, number][]) => ({
    rubro,
    prestamo: { montoOtorgado: total, totalAPagar: total, cuotaSemanal: 1000, fechaInicio: '2026-11-02', diaPago: 1 } as never,
    pagos: pagos.map(([fecha, monto]) => ({ fecha, monto })) as never,
  });
  const saldos = saldosDeSector([
    comercio('salon', 10_000, [['2026-12-01', 1000], ['2026-12-08', 1000]]),
    comercio('hotel', 99_000, []),
  ], 'comercio-y-servicios', '2026-12-13', 3);
  assert.deepEqual(saldos, [10_000, 9000, 8000]);
});

test('ventasDiarias: caja más web de los últimos días de la serie', () => {
  const serie = [{ fecha: '2026-12-11', caja: 1, web: 1 }, { fecha: '2026-12-12', caja: 2, web: 3 }, { fecha: '2026-12-13', caja: 0, web: 4 }];
  assert.deepEqual(ventasDiarias(serie, 2), [5, 4]);
  assert.deepEqual(ventasDiarias(serie, 30), [2, 5, 4]);
});

test('búsqueda: ignora acentos, mayúsculas y espacios de más; vacía coincide con todo', () => {
  assert.equal(coincideNombre('Panadería La Ñ', '  panaderia '), true);
  assert.equal(coincideNombre('Colmado Don Pepe', 'don   pepe'), true);
  assert.equal(coincideNombre('Colmado Don Pepe', 'farmacia'), false);
  assert.equal(coincideNombre('Colmado', '   '), true);
});

test('leerBusqueda: solo un texto, recortado a un largo razonable', () => {
  assert.equal(leerBusqueda('pepe'), 'pepe');
  assert.equal(leerBusqueda(['a', 'b']), '');
  assert.equal(leerBusqueda(null), '');
  assert.equal(leerBusqueda('x'.repeat(500)).length, 80);
});

test('consultaSector: conserva lo que no se toca y omite los valores por defecto', () => {
  assert.equal(consultaSector({ subrubro: null, orden: 'alfabetico', q: '' }), '?');
  assert.equal(consultaSector({ subrubro: 'salon', orden: 'peor', q: 'la ñ & co' }), '?subrubro=salon&orden=peor&q=la+%C3%B1+%26+co');
});
