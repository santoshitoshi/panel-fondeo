import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { InformeCliente } from './informe.ts';
import type { ResumenMes } from './analisis.ts';
import { ETIQUETA_DEMO, redactarAnalisisDemo } from './analisisDemo.ts';

const mes = (extra: Partial<ResumenMes> = {}): ResumenMes => ({
  mes: '2026-11', desde: '2026-11-01', hasta: '2026-11-30', dias: 30, parcial: false,
  total: 1_000_000, caja: 700_000, web: 300_000, montosMedios: { efectivo: 200_000, tarjeta: 500_000, online: 300_000, cripto: 0 },
  productoTop: { producto: 'Corte', monto: 400_000, participacion: 0.4 },
  previo: { mes: '2026-10', total: 800_000, dias: 30 }, variacion: 0.25,
  pagos: { cantidad: 4, monto: 400_000 }, cuotasAtrasadasAlCierre: 0, saldadoAlCierre: false, alertas: [], estado: 'ok', ...extra,
});
const informe = (m: ResumenMes): InformeCliente => ({ clienteId: 'x', nombre: 'Salón X', meses: [m] } as unknown as InformeCliente);
const analizar = (extra: Partial<ResumenMes> = {}) => { const m = mes(extra); return redactarAnalisisDemo(informe(m), m.mes); };

test('viene etiquetado como análisis de demostración', () => {
  const a = analizar();
  assert.equal(ETIQUETA_DEMO, 'Análisis de demostración');
  assert.deepEqual(a.origen, { tipo: 'demo', etiqueta: ETIQUETA_DEMO });
});

test('titular según cómo le fue contra el mes anterior', () => {
  assert.match(analizar({ variacion: 0.25 }).titular, /subieron 25%/);
  assert.match(analizar({ variacion: -0.38 }).titular, /bajaron 38%/);
  assert.match(analizar({ variacion: 0.02 }).titular, /parecid/);
  assert.match(analizar({ variacion: null, previo: null }).titular, /primer mes/i);
  assert.equal(analizar({ variacion: -0.38 }).tono, 'negativo');
  assert.equal(analizar({ variacion: 0.25 }).tono, 'positivo');
});

test('de 3 a 5 puntos, y cada uno cita sus números', () => {
  const a = analizar();
  assert.ok(a.puntos.length >= 3 && a.puntos.length <= 5);
  const todo = a.puntos.map((p) => p.texto).join(' ');
  assert.match(todo, /\$10,000\.00/); // ventas del mes
  assert.match(todo, /70%/); // caja
  assert.match(todo, /Corte/); // producto top
  assert.match(todo, /tarjeta/i); // medio principal
});

test('un mes sin ventas no inventa canal, medio ni producto', () => {
  const a = analizar({ total: 0, caja: 0, web: 0, montosMedios: { efectivo: 0, tarjeta: 0, online: 0, cripto: 0 }, productoTop: null, variacion: null });
  const todo = a.puntos.map((p) => p.texto).join(' ');
  assert.doesNotMatch(todo, /NaN|undefined|null/);
  assert.match(todo, /no registró ventas/i);
});

test('el mes parcial lo dice y compara con los mismos días', () => {
  const a = analizar({ mes: '2026-12', parcial: true, dias: 13, hasta: '2026-12-13', previo: { mes: '2026-11', total: 500_000, dias: 13 } });
  assert.match(a.titular, /en lo que va de diciembre/i);
  assert.match(a.puntos[0]!.texto, /13 días/);
});

test('cumplimiento de pagos: al día, atrasado y saldado', () => {
  assert.match(analizar().puntos.find((p) => p.tema === 'pagos')!.texto, /al día/);
  assert.match(analizar({ cuotasAtrasadasAlCierre: 2 }).puntos.find((p) => p.tema === 'pagos')!.texto, /2 cuotas atrasadas/);
  assert.match(analizar({ saldadoAlCierre: true }).puntos.find((p) => p.tema === 'pagos')!.texto, /quedó saldado/i);
});

test('mes en curso: los pagos dicen "va al día" o "tiene N cuotas atrasadas", no "cerró el mes"', () => {
  const enCurso = { mes: '2026-12', parcial: true, dias: 13, hasta: '2026-12-13' };
  const pagos = (extra: Partial<ResumenMes>) => analizar({ ...enCurso, ...extra }).puntos.find((p) => p.tema === 'pagos')!.texto;
  assert.match(pagos({}), /va al día\.$/);
  assert.match(pagos({ cuotasAtrasadasAlCierre: 1 }), /tiene 1 cuota atrasada\.$/);
  assert.match(pagos({ cuotasAtrasadasAlCierre: 2 }), /tiene 2 cuotas atrasadas\.$/);
  assert.match(pagos({ saldadoAlCierre: true }), /ya está saldado/i);
  for (const extra of [{}, { cuotasAtrasadasAlCierre: 2 }, { saldadoAlCierre: true }]) assert.doesNotMatch(pagos(extra), /cerr[óo]|quedó/i);
  // un mes terminado sigue hablando en pasado
  assert.match(analizar().puntos.find((p) => p.tema === 'pagos')!.texto, /cerró el mes al día/);
  assert.match(analizar({ cuotasAtrasadasAlCierre: 2 }).puntos.find((p) => p.tema === 'pagos')!.texto, /cerró el mes con 2 cuotas atrasadas/);
});

test('alertas del mes: ninguna, con alertas, o sin historia para evaluarlas', () => {
  const t = (m: Partial<ResumenMes>) => analizar(m).puntos.find((p) => p.tema === 'alertas')!.texto;
  assert.match(t({ alertas: [] }), /sin alertas/i);
  assert.match(t({ alertas: null, estado: null }), /historia suficiente/i);
  const alerta = { tipo: 'pagos_atrasados', severidad: 'riesgo', evidencia: { cuotasAtrasadas: 2, cuotaSemanal: 1, montoAtrasado: 2 } } as const;
  assert.match(t({ alertas: [alerta], estado: 'riesgo' }), /pagos atrasados/i);
});

test('la recomendación se ajusta a la alerta más urgente y al estado', () => {
  const pagos = { tipo: 'pagos_atrasados', severidad: 'riesgo', evidencia: { cuotasAtrasadas: 2, cuotaSemanal: 1, montoAtrasado: 2 } } as const;
  const caida = { tipo: 'caida_ventas', severidad: 'riesgo', evidencia: { ultimos14d: 1, promedioPrevio14d: 2, variacion: -0.5 } } as const;
  const r1 = analizar({ alertas: [caida, pagos], estado: 'riesgo' }).recomendacion;
  assert.equal(r1.estado, 'riesgo');
  assert.match(r1.texto, /pago/i); // pagos atrasados pesa más que la caída
  const r2 = analizar({ alertas: [caida], estado: 'riesgo' }).recomendacion;
  assert.match(r2.texto, /ventas/i);
  const r3 = analizar().recomendacion;
  assert.equal(r3.estado, 'ok');
});

test('mes que no existe: error claro', () => {
  const m = mes();
  assert.throws(() => redactarAnalisisDemo(informe(m), '2026-01'), RangeError);
});

test('sobrevive a JSON.stringify (cruza de servidor a navegador)', () => {
  const a = analizar();
  assert.deepEqual(JSON.parse(JSON.stringify(a)), a);
});

test('mes en curso: el punto de alertas dice "hasta hoy" y no "al cerrar el mes"', () => {
  const enCurso = { mes: '2026-12', parcial: true, dias: 13, hasta: '2026-12-13' };
  const t = (m: Partial<ResumenMes>) => analizar({ ...enCurso, ...m }).puntos.find((p) => p.tema === 'alertas')!.texto;
  const alerta = { tipo: 'pagos_atrasados', severidad: 'riesgo', evidencia: { cuotasAtrasadas: 2, cuotaSemanal: 1, montoAtrasado: 2 } } as const;
  assert.match(t({ alertas: [] }), /^Sin alertas hasta hoy\.$/);
  assert.match(t({ alertas: [alerta], estado: 'riesgo' }), /^Alertas hasta hoy: pagos atrasados\.$/i);
  assert.doesNotMatch(t({ alertas: [] }) + t({ alertas: [alerta], estado: 'riesgo' }), /cerrar/);
  // un mes terminado sigue hablando de su cierre
  assert.match(analizar({ alertas: [] }).puntos.find((p) => p.tema === 'alertas')!.texto, /al cerrar el mes/);
});

const clave = (extra: Partial<ResumenMes> = {}) => Object.fromEntries(analizar(extra).puntos.map((p) => [p.tema, p.clave]));
const alertaDe = (severidad: 'riesgo' | 'atencion') => ({ tipo: 'cobertura_baja', severidad }) as unknown as NonNullable<ResumenMes['alertas']>[number];

test('cada punto trae un valor clave con su tono, además del texto', () => {
  const a = analizar();
  for (const p of a.puntos) {
    assert.ok(p.clave.valor.length > 0, p.tema);
    assert.ok(['positivo', 'neutro', 'atencion', 'riesgo'].includes(p.clave.tono), p.tema);
    assert.ok(p.texto.length > 0);
  }
  assert.deepEqual(clave(), {
    ventas: { valor: '+25%', tono: 'positivo' },
    canal: { valor: '70% caja', tono: 'neutro' },
    producto: { valor: 'Corte · 40%', tono: 'neutro' },
    pagos: { valor: 'Al día', tono: 'positivo' },
    alertas: { valor: 'Sin alertas', tono: 'positivo' },
  });
});

test('valor clave de ventas: sube, parecido, baja y baja mucho', () => {
  assert.deepEqual(clave({ variacion: 0.02 }).ventas, { valor: '+2%', tono: 'neutro' });
  assert.deepEqual(clave({ variacion: -0.08 }).ventas, { valor: '-8%', tono: 'atencion' });
  assert.deepEqual(clave({ variacion: -0.38 }).ventas, { valor: '-38%', tono: 'riesgo' });
  assert.deepEqual(clave({ variacion: null, previo: null }).ventas, { valor: '$10,000', tono: 'neutro' });
  assert.deepEqual(clave({ total: 0, caja: 0, web: 0, montosMedios: { efectivo: 0, tarjeta: 0, online: 0, cripto: 0 }, productoTop: null, variacion: null, previo: null }).ventas, { valor: 'Sin ventas', tono: 'atencion' });
});

test('valor clave de pagos y alertas', () => {
  assert.deepEqual(clave({ cuotasAtrasadasAlCierre: 2 }).pagos, { valor: '2 atrasadas', tono: 'riesgo' });
  assert.deepEqual(clave({ cuotasAtrasadasAlCierre: 1 }).pagos, { valor: '1 atrasada', tono: 'riesgo' });
  assert.deepEqual(clave({ saldadoAlCierre: true }).pagos, { valor: 'Saldado', tono: 'positivo' });
  assert.deepEqual(clave({ alertas: null }).alertas, { valor: 'Sin historia', tono: 'neutro' });
  assert.deepEqual(clave({ alertas: [alertaDe('atencion')] }).alertas, { valor: '1 alerta', tono: 'atencion' });
  assert.deepEqual(clave({ alertas: [alertaDe('atencion'), alertaDe('riesgo')] }).alertas, { valor: '2 alertas', tono: 'riesgo' });
});

test('D84: el análisis menciona el cripto solo si el comercio cobró en cripto, sin pasar de 5 puntos', () => {
  const con = analizar({ montosMedios: { efectivo: 200_000, tarjeta: 400_000, online: 300_000, cripto: 100_000 } });
  const canal = con.puntos.find((p) => p.tema === 'canal')!.texto;
  assert.match(canal, /en cripto \(USDC\/USDT, simulado\)/);
  assert.match(canal, /10,0\s?%|10%/);
  assert.ok(con.puntos.length <= 5);
  assert.doesNotMatch(analizar().puntos.find((p) => p.tema === 'canal')!.texto, /cripto/);
});
