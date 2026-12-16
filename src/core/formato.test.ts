import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearProviders } from '../providers/index.ts';
import { sumarDias } from '../domain/fechas.ts';
import type { Alerta } from './alertas.ts';
import { evaluarAlertas } from './alertas.ts';
import type { Comparacion, SemanaConciliada } from './conciliacion.ts';
import { temporadaDeSector } from './estacionalidad.ts';
import {
  etiquetaEstado, etiquetaRubro, etiquetaTipoAlerta, explicarAlerta, formatearFechaLarga, formatearCentavos, formatearCobertura,
  estadoCuotas, filasConciliacion, textoCuotas, formatearPorcentaje, formatearVariacion, fraseEstado, nombreDia, nombreMes, abreviarHash, notaConciliacion, notaEstimacion, textoRenovacion } from './formato.ts';

test('formatearCentavos (es-PR): dólares con coma de miles, punto decimal y siempre dos decimales', () => {
  assert.equal(formatearCentavos(0), '$0.00');
  assert.equal(formatearCentavos(412_000), '$4,120.00');
  assert.equal(formatearCentavos(665_000), '$6,650.00');
  assert.equal(formatearCentavos(5), '$0.05');
  assert.equal(formatearCentavos(50), '$0.50');
  assert.equal(formatearCentavos(123_456_789), '$1,234,567.89');
  assert.equal(formatearCentavos(99_999), '$999.99');
  assert.equal(formatearCentavos(100_000), '$1,000.00');
  assert.equal(formatearCentavos(-250_000), '-$2,500.00');
});

test('formatearCentavos: un monto que no es entero es un error, no se redondea en silencio', () => {
  assert.throws(() => formatearCentavos(10.5), RangeError);
});

test('formatearPorcentaje y formatearVariacion: redondean al entero; la variación lleva signo', () => {
  assert.equal(formatearPorcentaje(0.38045), '38%');
  assert.equal(formatearPorcentaje(0.375), '38%');
  assert.equal(formatearPorcentaje(0.25), '25%');
  assert.equal(formatearVariacion(-0.38045), '-38%');
  assert.equal(formatearVariacion(0.5), '+50%');
  assert.equal(formatearVariacion(0), '0%');
  assert.equal(formatearVariacion(null), 'sin base');
});

test('formatearCobertura: una decimal truncada con punto, para que 2.999x nunca se lea como 3.0x', () => {
  assert.equal(formatearCobertura(2.999), '2.9x');
  assert.equal(formatearCobertura(3), '3.0x');
  assert.equal(formatearCobertura(5.8), '5.8x'); // 5.8 * 10 = 57.99999999999999 en float
  assert.equal(formatearCobertura(10.76), '10.7x');
  assert.equal(formatearCobertura(1234.56), '1,234.5x');
  assert.equal(formatearCobertura(0), '0.0x');
});

test('etiquetaEstado', () => {
  assert.equal(etiquetaEstado('ok'), 'Estable');
  assert.equal(etiquetaEstado('atencion'), 'Atención');
  assert.equal(etiquetaEstado('riesgo'), 'Riesgo');
});

test('formatearFechaLarga: día, mes abreviado y año, sin ambigüedad entre dd/mm y mm/dd (D33)', () => {
  assert.equal(formatearFechaLarga('2026-12-14'), '14 dic 2026');
  assert.equal(formatearFechaLarga('2027-01-05'), '5 ene 2027');
  assert.equal(formatearFechaLarga('2026-03-31'), '31 mar 2026');
  assert.deepEqual(
    ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'].map((m) => formatearFechaLarga(`2026-${m}-10`).split(' ')[1]),
    ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'],
  );
});

test('etiquetaRubro: nombre para mostrar de cada rubro (D33)', () => {
  assert.equal(etiquetaRubro('ganaderia'), 'Ganadería');
  assert.equal(etiquetaRubro('lavadero'), 'Lavadero');
  assert.equal(etiquetaRubro('restaurante'), 'Restaurante');
  assert.equal(etiquetaRubro('salon'), 'Salón');
  // D86
  assert.deepEqual(
    (['colmado', 'minimercado', 'ferreteria', 'ropa', 'libreria', 'farmacia', 'clinica', 'consultorio', 'laboratorio', 'optica', 'hotel', 'parador', 'tours', 'autos'] as const).map(etiquetaRubro),
    ['Colmado', 'Minimercado', 'Ferretería', 'Tienda de ropa', 'Librería', 'Farmacia', 'Clínica', 'Consultorio', 'Laboratorio', 'Óptica', 'Hotel pequeño', 'Parador', 'Tours', 'Alquiler de autos'],
  );
});

test('etiquetaTipoAlerta: coincide con el título que da explicarAlerta', () => {
  assert.equal(etiquetaTipoAlerta('caida_ventas'), 'Caída de ventas');
  assert.equal(etiquetaTipoAlerta('cobertura_baja'), 'Cobertura de cuota baja');
  assert.equal(etiquetaTipoAlerta('conciliacion'), 'Diferencia en conciliación');
  assert.equal(etiquetaTipoAlerta('pagos_atrasados'), 'Pagos atrasados');
});

// ---------- Explicación de alertas ----------

test('PLAN: la caída de ventas se explica como "bajó 38%: $4.120 vs $6.650"', () => {
  const alerta: Alerta = {
    tipo: 'caida_ventas', severidad: 'riesgo',
    evidencia: { ultimos14d: 412_000, promedioPrevio14d: 665_000, variacion: (412_000 - 665_000) / 665_000 },
  };
  const { titulo, detalle } = explicarAlerta(alerta);
  assert.equal(titulo, 'Caída de ventas');
  assert.deepEqual(detalle, ['bajó 38%: $4,120.00 vs $6,650.00']);
});

test('la cobertura baja se explica con la razón, las ventas semanales y la cuota', () => {
  const alerta: Alerta = {
    tipo: 'cobertura_baja', severidad: 'atencion',
    evidencia: { cobertura: 2.999, ventasSemanales: 299_900, cuotaSemanal: 100_000 },
  };
  const { titulo, detalle } = explicarAlerta(alerta);
  assert.equal(titulo, 'Cobertura de cuota baja');
  assert.deepEqual(detalle, ['2.9x: ventas semanales de $2,999.00 vs cuota de $1,000.00']);
});

test('los pagos atrasados se explican con las cuotas y lo que falta pagar', () => {
  const una: Alerta = { tipo: 'pagos_atrasados', severidad: 'atencion', evidencia: { cuotasAtrasadas: 1, cuotaSemanal: 100_000, montoAtrasado: 100_000 } };
  assert.deepEqual(explicarAlerta(una), { titulo: 'Pagos atrasados', detalle: ['1 cuota atrasada: $1,000.00 sin pagar (cuota semanal de $1,000.00)'] });
  const dos: Alerta = { tipo: 'pagos_atrasados', severidad: 'riesgo', evidencia: { cuotasAtrasadas: 2, cuotaSemanal: 45_000, montoAtrasado: 90_000 } };
  assert.deepEqual(explicarAlerta(dos).detalle, ['2 cuotas atrasadas: $900.00 sin pagar (cuota semanal de $450.00)']);
});

const comparacion = (esperado: number, depositado: number, marcada: boolean): Comparacion => ({
  esperado, depositado, diferencia: esperado - depositado, faltante: esperado === 0 ? null : (esperado - depositado) / esperado, marcada,
});
const semana = (lunes: string, efectivo: Comparacion, tarjetas: Comparacion, total: Comparacion): SemanaConciliada => ({
  lunes, efectivo, tarjetas, cripto: comparacion(1, 1, false), total,
});

test('la conciliación dice qué origen falló, semana por semana (D9)', () => {
  const alerta: Alerta = {
    tipo: 'conciliacion', severidad: 'riesgo',
    evidencia: {
      semanas: [
        semana('2026-11-30', comparacion(1_000_000, 750_000, true), comparacion(2_910_000, 2_910_000, false), comparacion(3_910_000, 3_660_000, true)),
        semana('2026-12-07', comparacion(1_000_000, 800_000, true), comparacion(1_000_000, 900_000, true), comparacion(2_000_000, 1_700_000, true)),
      ],
    },
  };
  const { titulo, detalle } = explicarAlerta(alerta);
  assert.equal(titulo, 'Diferencia en conciliación');
  assert.deepEqual(detalle, [
    'Semana del 30 nov 2026, efectivo: depositó $7,500.00 de $10,000.00 esperado (faltó $2,500.00, 25%)',
    'Semana del 7 dic 2026, efectivo: depositó $8,000.00 de $10,000.00 esperado (faltó $2,000.00, 20%)',
    'Semana del 7 dic 2026, tarjetas: depositó $9,000.00 de $10,000.00 esperado (faltó $1,000.00, 10%)',
  ]);
});

test('si solo el total está marcado, la línea habla del total', () => {
  const alerta: Alerta = {
    tipo: 'conciliacion', severidad: 'riesgo',
    evidencia: { semanas: [semana('2026-11-30', comparacion(1_000_000, 960_000, false), comparacion(1_000_000, 940_000, false), comparacion(2_000_000, 1_900_000, true))] },
  };
  assert.deepEqual(explicarAlerta(alerta).detalle, ['Semana del 30 nov 2026, total: depositó $19,000.00 de $20,000.00 esperado (faltó $1,000.00, 5%)']);
});

test('mock: la alerta de c-salon se explica con porcentaje y los dos montos', async () => {
  const p = crearProviders('mock');
  const hasta = p.fechaCorte();
  const rango = { desde: sumarDias(hasta, -119), hasta };
  const cliente = await p.clientes.obtener('c-salon');
  assert.ok(cliente);
  const [ventas, depositos, pagos] = await Promise.all([
    p.ventas.ventas('c-salon', rango), p.banco.depositos('c-salon', rango), p.pagos.pagos('c-salon', { desde: cliente.prestamo.fechaInicio, hasta }),
  ]);
  const [alerta] = evaluarAlertas(cliente, ventas, depositos, rango, pagos);
  assert.ok(alerta);
  assert.match(explicarAlerta(alerta).detalle[0]!, /^bajó \d+%: \$[\d,]+\.\d{2} vs \$[\d,]+\.\d{2}$/);
});

test('nombreDia: 0 es domingo y 6 sábado, como diaSemana', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6].map(nombreDia), ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado']);
  assert.throws(() => nombreDia(7), RangeError);
});

const caida: Alerta = { tipo: 'caida_ventas', severidad: 'riesgo', evidencia: { ultimos14d: 1, promedioPrevio14d: 2, variacion: -0.5 } };
const conc: Alerta = { tipo: 'conciliacion', severidad: 'riesgo', evidencia: { semanas: [] } };
const atrasos: Alerta = { tipo: 'pagos_atrasados', severidad: 'atencion', evidencia: { cuotasAtrasadas: 1, cuotaSemanal: 1, montoAtrasado: 1 } };
const cobertura: Alerta = { tipo: 'cobertura_baja', severidad: 'atencion', evidencia: { cobertura: 2, ventasSemanales: 2, cuotaSemanal: 1 } };

test('fraseEstado: sin alertas', () => {
  assert.equal(fraseEstado([]), 'Sin alertas activas.');
});

test('fraseEstado: nombra las alertas que fijan el estado, no las de menor severidad', () => {
  assert.equal(fraseEstado([caida]), 'Por caída de ventas.');
  assert.equal(fraseEstado([caida, atrasos]), 'Por caída de ventas.'); // el estado es Riesgo: la de Atención no lo causa
  assert.equal(fraseEstado([cobertura, atrasos]), 'Por cobertura de cuota baja y pagos atrasados.');
  assert.equal(fraseEstado([caida, cobertura, conc]), 'Por caída de ventas y diferencia en conciliación.');
});

test('filasConciliacion: una fila por origen marcado, con montos y porcentaje por separado', () => {
  const cmp = (esperado: number, depositado: number, marcada: boolean) => ({
    esperado, depositado, diferencia: esperado - depositado, faltante: esperado === 0 ? null : (esperado - depositado) / esperado, marcada,
  });
  const semana = { lunes: '2026-11-30', efectivo: cmp(100_000, 70_000, true), tarjetas: cmp(50_000, 50_000, false), cripto: comparacion(0, 0, false), total: cmp(150_000, 120_000, true) };
  const sinOrigen = { lunes: '2026-12-07', efectivo: cmp(10_000, 10_000, false), tarjetas: cmp(10_000, 10_000, false), cripto: comparacion(0, 0, false), total: cmp(20_000, 18_000, true) };
  const filas = filasConciliacion({ tipo: 'conciliacion', severidad: 'riesgo', evidencia: { semanas: [semana, sinOrigen] } });
  assert.deepEqual(filas, [
    { semana: '30 nov 2026', origen: 'Efectivo', depositado: '$700.00', esperado: '$1,000.00', faltante: '$300.00', pct: '30%' },
    { semana: '7 dic 2026', origen: 'Total', depositado: '$180.00', esperado: '$200.00', faltante: '$20.00', pct: '10%' },
  ]);
});

test('estadoCuotas: Al día en verde sin atrasadas; 1 cuota en Atención; 2 o más en Riesgo (D30)', () => {
  assert.deepEqual(estadoCuotas(0), { texto: 'Al día', estado: 'ok' });
  assert.deepEqual(estadoCuotas(1), { texto: '1 cuota atrasada', estado: 'atencion' });
  assert.deepEqual(estadoCuotas(2), { texto: '2 cuotas atrasadas', estado: 'riesgo' });
  assert.deepEqual(estadoCuotas(5), { texto: '5 cuotas atrasadas', estado: 'riesgo' });
});

test('textoCuotas: "13 de 35 cuotas"', () => {
  assert.equal(textoCuotas(13, 35), '13 de 35 cuotas');
  assert.equal(textoCuotas(1, 1), '1 de 1 cuotas');
});

test('nombreMes: mes escrito en español y año', () => {
  assert.equal(nombreMes('2026-11'), 'noviembre 2026');
  assert.equal(nombreMes('2027-01'), 'enero 2027');
  assert.throws(() => nombreMes('2026-13'), RangeError);
});

test('D84 abreviarHash: deja el comienzo y el final de la transacción; uno corto queda igual', () => {
  assert.equal(abreviarHash(`0x1a2b3c${'0'.repeat(52)}d4e5f6`), '0x1a2b3c…d4e5f6');
  assert.equal(abreviarHash('0xabc'), '0xabc');
});

test('los textos que comparten la pantalla y el PDF del informe salen de un solo lugar (D42, D124)', () => {
  const base = { candidato: false, yaElegible: false, fechaElegible: '2027-02-01', fraccionPagada: 0.3, umbralPct: 50, montoUmbral: 100_000, motivos: [] };
  assert.deepEqual(textoRenovacion({ ...base, candidato: true, yaElegible: true }), { tono: 'ok', texto: 'Candidato a renovar', detalle: 'Puede volver a aplicar y no tiene alertas: conviene llamarlo para ofrecerle un préstamo.', motivos: [] });
  assert.deepEqual(textoRenovacion({ ...base, yaElegible: true, motivos: ['pagos_atrasados'] }), { tono: 'atencion', texto: 'Puede aplicar, no recomendado', detalle: 'Tiene alertas activas.', motivos: [etiquetaTipoAlerta('pagos_atrasados')] });
  assert.equal(textoRenovacion(base).detalle, 'Cruza el 50% pagado el 1 feb 2027.');
  assert.match(notaConciliacion({ efectivo: 100, tarjetas: 200 }, false), /efectivo \$1\.00, tarjetas \$2\.00\. En rojo/);
  assert.ok(!notaConciliacion({ efectivo: 0, tarjetas: 0 }, false).includes('Cripto'));
  assert.match(notaConciliacion({ efectivo: 0, tarjetas: 0 }, true), /Cripto \(simulado\)/);
  assert.match(notaEstimacion('2026-12-13'), /las últimas 8 \(hasta 13 dic 2026\)\. No considera tendencia, estacionalidad ni feriados/);
  const turismo = notaEstimacion('2026-12-13', temporadaDeSector('turismo'));
  assert.match(turismo, /^Incluye temporada alta dic–abr\. .*No considera tendencia ni feriados\.$/);
});
