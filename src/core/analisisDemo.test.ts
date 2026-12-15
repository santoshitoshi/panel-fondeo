import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { InformeCliente } from './informe.ts';
import type { ResumenMes } from './analisis.ts';
import { ETIQUETA_DEMO, redactarAnalisisDemo } from './analisisDemo.ts';

const mes = (extra: Partial<ResumenMes> = {}): ResumenMes => ({
  mes: '2026-11', desde: '2026-11-01', hasta: '2026-11-30', dias: 30, parcial: false,
  total: 1_000_000, caja: 700_000, web: 300_000, montosMedios: { efectivo: 200_000, tarjeta: 500_000, online: 300_000 },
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
  const a = analizar({ total: 0, caja: 0, web: 0, montosMedios: { efectivo: 0, tarjeta: 0, online: 0 }, productoTop: null, variacion: null });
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
