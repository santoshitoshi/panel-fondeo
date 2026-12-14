// Formato para mostrar: centavos a texto y explicación de alertas (D14). Funciones puras.
// El dinero sigue siendo centavos enteros en todo el resto del código; solo acá se vuelve texto.

import type { Centavos, FechaISO } from '../domain/types.ts';
import type { Alerta, Estado } from './alertas.ts';
import type { Comparacion, SemanaConciliada } from './conciliacion.ts';

// Formato es-PR (Puerto Rico): dólares, coma de miles y punto decimal. Se arma a mano y no con Intl,
// para que el resultado no dependa de los datos de locale de cada runtime (D25).
const conComasDeMiles = (entero: number): string => String(entero).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

/** 412000 -> "$4,120.00"; 5 -> "$0.05". Siempre dos decimales. */
export function formatearCentavos(monto: Centavos): string {
  if (!Number.isInteger(monto)) throw new RangeError(`el monto debe ser un entero de centavos: ${monto}`);
  const abs = Math.abs(monto);
  const dolares = conComasDeMiles(Math.trunc(abs / 100));
  return `${monto < 0 ? '-' : ''}$${dolares}.${String(abs % 100).padStart(2, '0')}`;
}

/** 0.38 -> "38%". Sin signo: el texto que lo rodea dice si subió o bajó. */
export function formatearPorcentaje(fraccion: number): string {
  return `${Math.round(Math.abs(fraccion) * 100)}%`;
}

/** -0.38 -> "-38%", 0.5 -> "+50%". null: no había ventas previas con qué comparar. */
export function formatearVariacion(variacion: number | null): string {
  if (variacion === null) return 'sin base';
  const pct = Math.round(variacion * 100);
  return pct > 0 ? `+${pct}%` : pct < 0 ? `${pct}%` : '0%';
}

/** 2.999 -> "2.9x". Se trunca, no se redondea: una cobertura bajo 3x nunca debe leerse como "3.0x". */
export function formatearCobertura(cobertura: number): string {
  const decimas = Math.floor(cobertura * 10 + 1e-9); // el epsilon cubre 5.8 * 10 = 57.99999999999999
  return `${conComasDeMiles(Math.trunc(decimas / 10))}.${decimas % 10}x`;
}

/** '2026-11-30' -> "30/11". */
export function formatearFecha(fecha: FechaISO): string {
  const [, mes, dia] = fecha.split('-');
  return `${dia}/${mes}`;
}

const ETIQUETAS_ESTADO: Record<Estado, string> = { ok: 'OK', atencion: 'Atención', riesgo: 'Riesgo' };
export const etiquetaEstado = (estado: Estado): string => ETIQUETAS_ESTADO[estado];

export type Explicacion = { titulo: string; detalle: string[] };

function lineaConciliacion(lunes: FechaISO, origen: string, c: Comparacion): string {
  const pct = c.faltante === null ? '' : `, ${formatearPorcentaje(c.faltante)}`;
  return (
    `Semana del ${formatearFecha(lunes)}, ${origen}: depositó ${formatearCentavos(c.depositado)} ` +
    `de ${formatearCentavos(c.esperado)} esperado (faltó ${formatearCentavos(c.diferencia)}${pct})`
  );
}

// Una línea por origen marcado, para que se vea cuál falló (D9). Si solo el total supera el umbral, una del total.
function lineasDeSemana(s: SemanaConciliada): string[] {
  const origenes = [
    { origen: 'efectivo', c: s.efectivo },
    { origen: 'tarjetas', c: s.tarjetas },
  ].filter(({ c }) => c.marcada);
  if (origenes.length === 0) return s.total.marcada ? [lineaConciliacion(s.lunes, 'total', s.total)] : [];
  return origenes.map(({ origen, c }) => lineaConciliacion(s.lunes, origen, c));
}

/** Cada alerta explica su número (PLAN sección 3), a partir de su evidencia estructurada. */
export function explicarAlerta(alerta: Alerta): Explicacion {
  switch (alerta.tipo) {
    case 'caida_ventas': {
      const { variacion, ultimos14d, promedioPrevio14d } = alerta.evidencia;
      return {
        titulo: 'Caída de ventas',
        detalle: [`bajó ${formatearPorcentaje(variacion)}: ${formatearCentavos(ultimos14d)} vs ${formatearCentavos(promedioPrevio14d)}`],
      };
    }
    case 'cobertura_baja': {
      const { cobertura, ventasSemanales, cuotaSemanal } = alerta.evidencia;
      return {
        titulo: 'Cobertura de cuota baja',
        detalle: [`${formatearCobertura(cobertura)}: ventas semanales de ${formatearCentavos(ventasSemanales)} vs cuota de ${formatearCentavos(cuotaSemanal)}`],
      };
    }
    case 'pagos_atrasados': {
      const { cuotasAtrasadas, cuotaSemanal, montoAtrasado } = alerta.evidencia;
      const cuotas = cuotasAtrasadas === 1 ? '1 cuota atrasada' : `${cuotasAtrasadas} cuotas atrasadas`;
      return {
        titulo: 'Pagos atrasados',
        detalle: [`${cuotas}: ${formatearCentavos(montoAtrasado)} sin pagar (cuota semanal de ${formatearCentavos(cuotaSemanal)})`],
      };
    }
    case 'conciliacion':
      return { titulo: 'Diferencia en conciliación', detalle: alerta.evidencia.semanas.flatMap(lineasDeSemana) };
  }
}
