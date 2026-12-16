import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Rubro } from '../domain/types.ts';
import type { Alerta, Estado } from './alertas.ts';
import type { FilaCartera } from './cartera.ts';
import { candidatosRenovar, detalleKpis, dividirLista, kpisDeCartera, proximosPagos, requierenAtencion, textoCandidatosPorSector, textoComerciosAtrasados, textoPrestamos } from './inicio.ts';

const alerta = (tipo: Alerta['tipo'], severidad: 'atencion' | 'riesgo'): Alerta =>
  ({ tipo, severidad, evidencia: { cobertura: 1, ventasSemanales: 1, cuotaSemanal: 1 } }) as unknown as Alerta;

const fila = (id: string, extra: Partial<FilaCartera> = {}, rubro: Rubro = 'salon', estado: Estado = 'ok'): FilaCartera => ({
  clienteId: id, nombre: `Comercio ${id}`, rubro, ventas30d: 0, variacion30d: null, cobertura: 5, estado, alertas: [],
  montoPrestamo: 0, saldo: 0, fraccionPagada: 0, candidatoRenovar: false, proximoPago: null, cobradoMes: 0, cuotasAtrasadas: 0, montoProximoPago: 0, aceptaCripto: false,
  ...extra,
});

test('kpisDeCartera: suma prestado, saldo, cobrado del mes y cuotas atrasadas; cuenta candidatos', () => {
  const filas = [
    fila('a', { montoPrestamo: 1_000_00, saldo: 400_00, cobradoMes: 100_00, cuotasAtrasadas: 2 }),
    fila('b', { montoPrestamo: 500_00, saldo: 0, cobradoMes: 50_00, candidatoRenovar: true }),
    fila('c', { montoPrestamo: 250_00, saldo: 250_00, cuotasAtrasadas: 1, candidatoRenovar: true }),
  ];
  assert.deepEqual(kpisDeCartera(filas), { montoPrestado: 1_750_00, saldoPorCobrar: 650_00, cobradoMes: 150_00, cuotasAtrasadas: 3, candidatos: 2 });
  assert.deepEqual(kpisDeCartera([]), { montoPrestado: 0, saldoPorCobrar: 0, cobradoMes: 0, cuotasAtrasadas: 0, candidatos: 0 });
});

test('requierenAtencion: solo los de Riesgo, peor primero; el motivo son las alertas de Riesgo', () => {
  const filas = [
    fila('ok', {}, 'salon', 'ok'),
    fila('atencion', { alertas: [alerta('cobertura_baja', 'atencion')] }, 'salon', 'atencion'),
    fila('r2', { cobertura: 4, rubro: 'ganaderia', alertas: [alerta('pagos_atrasados', 'riesgo'), alerta('caida_ventas', 'atencion')] }, 'ganaderia', 'riesgo'),
    fila('r1', { cobertura: 1, alertas: [alerta('caida_ventas', 'riesgo'), alerta('conciliacion', 'riesgo')] }, 'lavadero', 'riesgo'),
  ];
  const r = requierenAtencion(filas);
  assert.deepEqual(r.map((x) => x.clienteId), ['r1', 'r2']); // cobertura menor primero (D12)
  assert.deepEqual(r[0]!.motivos, ['caida_ventas', 'conciliacion']);
  assert.deepEqual(r[1]!.motivos, ['pagos_atrasados']); // la alerta de Atención no es motivo
  assert.deepEqual([r[0]!.sector, r[1]!.sector], ['comercio-y-servicios', 'agropecuario']);
  assert.deepEqual(requierenAtencion([fila('x')]), []);
});

test('candidatosRenovar: solo candidatos, el más pagado primero; desempate por nombre', () => {
  const filas = [
    fila('a', { candidatoRenovar: true, fraccionPagada: 0.7 }),
    fila('b', { fraccionPagada: 0.99 }), // no es candidato
    fila('c', { candidatoRenovar: true, fraccionPagada: 0.95 }),
    fila('d', { candidatoRenovar: true, fraccionPagada: 0.7 }),
  ];
  assert.deepEqual(candidatosRenovar(filas).map((c) => [c.clienteId, c.fraccionPagada]), [['c', 0.95], ['a', 0.7], ['d', 0.7]]);
  assert.deepEqual(candidatosRenovar([]), []);
});

test('proximosPagos: los que vencen en los próximos 7 días, el más cercano primero; el borde es inclusivo', () => {
  const corte = '2026-12-13';
  const filas = [
    fila('lejos', { proximoPago: '2026-12-21', montoProximoPago: 9_00 }), // 8 días: fuera
    fila('borde', { proximoPago: '2026-12-20', montoProximoPago: 3_00, cuotasAtrasadas: 1 }), // 7 días: dentro
    fila('manana', { proximoPago: '2026-12-14', montoProximoPago: 2_00 }),
    fila('saldado', { proximoPago: null }),
    fila('hoy', { proximoPago: '2026-12-13', montoProximoPago: 1_00 }), // ya venció con el corte: no es "próximo"
  ];
  const r = proximosPagos(filas, corte);
  assert.deepEqual(r.map((p) => [p.clienteId, p.fecha, p.monto, p.cuotasAtrasadas]), [['manana', '2026-12-14', 2_00, 0], ['borde', '2026-12-20', 3_00, 1]]);
  assert.deepEqual(proximosPagos(filas, corte, 1).map((p) => p.clienteId), ['manana']);
  assert.deepEqual(proximosPagos([], corte), []);
});

test('dividirLista: los primeros N visibles y el resto aparte; sin tocar la entrada', () => {
  const datos = [1, 2, 3, 4, 5, 6, 7, 8];
  assert.deepEqual(dividirLista(datos, 6), { visibles: [1, 2, 3, 4, 5, 6], resto: [7, 8] });
  assert.deepEqual(dividirLista([1, 2, 3], 6), { visibles: [1, 2, 3], resto: [] }); // sin botón
  assert.deepEqual(dividirLista([1, 2, 3, 4, 5, 6], 6), { visibles: [1, 2, 3, 4, 5, 6], resto: [] }); // justo 6: sin botón
  assert.deepEqual(dividirLista([], 6), { visibles: [], resto: [] });
  assert.deepEqual(datos, [1, 2, 3, 4, 5, 6, 7, 8]);
});

test('detalleKpis: préstamos, comercios con atraso y candidatos por sector', () => {
  const filas = [
    fila('a', { cuotasAtrasadas: 2, candidatoRenovar: true }, 'ganaderia'),
    fila('b', { cuotasAtrasadas: 1 }, 'restaurante'),
    fila('c', { candidatoRenovar: true }, 'salon'),
    fila('d', {}, 'lavadero'),
  ];
  assert.deepEqual(detalleKpis(filas), { prestamos: 4, comerciosAtrasados: 2, candidatosPorSector: { agropecuario: 1, 'comercio-y-servicios': 1, gastronomia: 0, salud: 0, turismo: 0 } });
});

test('textos de las KPI: singular, plural, cero y reparto parejo o desigual', () => {
  assert.equal(textoPrestamos(16), '16 préstamos');
  assert.equal(textoPrestamos(1), '1 préstamo');
  assert.equal(textoComerciosAtrasados(3), 'en 3 comercios');
  assert.equal(textoComerciosAtrasados(1), 'en 1 comercio');
  assert.equal(textoComerciosAtrasados(0), 'ningún comercio atrasado');
  assert.equal(textoCandidatosPorSector({ agropecuario: 1, 'comercio-y-servicios': 1, gastronomia: 1, salud: 1, turismo: 1 }), '1 por sector');
  // D98: un sector con más que el resto, y el resto parejo, se dice corto (es el caso de la cartera simulada).
  assert.equal(textoCandidatosPorSector({ agropecuario: 1, 'comercio-y-servicios': 2, gastronomia: 1, salud: 1, turismo: 1 }), '2 en Comercio y servicios, 1 en los demás');
  assert.equal(textoCandidatosPorSector({ agropecuario: 2, 'comercio-y-servicios': 1, gastronomia: 0, salud: 0, turismo: 0 }), '2 Agropecuario · 1 Comercio y servicios');
  assert.equal(textoCandidatosPorSector({ agropecuario: 0, 'comercio-y-servicios': 0, gastronomia: 0, salud: 0, turismo: 0 }), 'ninguno por ahora');
});
