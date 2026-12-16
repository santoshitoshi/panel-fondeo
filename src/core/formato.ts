// Formato para mostrar: centavos a texto y explicación de alertas (D14). Funciones puras.
// El dinero sigue siendo centavos enteros en todo el resto del código; solo acá se vuelve texto.

import type { Centavos, FechaISO, Rubro } from '../domain/types.ts';
import type { Alerta, Estado } from './alertas.ts';
import type { Comparacion, SemanaConciliada } from './conciliacion.ts';
import type { Temporada } from './estacionalidad.ts';
import type { Renovacion } from './renovacion.ts';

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


const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/** "13 dic": para títulos cortos. */
export const formatearFechaCorta = (fecha: FechaISO): string => formatearFechaLarga(fecha).split(' ').slice(0, 2).join(' ');

/** '2026-12-14' -> "14 dic 2026". Con el mes escrito no se confunde dd/mm con mm/dd. */
export function formatearFechaLarga(fecha: FechaISO): string {
  const [anio, mes, dia] = fecha.split('-');
  return `${Number(dia)} ${MESES[Number(mes) - 1]} ${anio}`;
}

const ETIQUETAS_RUBRO: Record<Rubro, string> = {
  ganaderia: 'Ganadería', lavadero: 'Lavadero', restaurante: 'Restaurante', salon: 'Salón',
  colmado: 'Colmado', minimercado: 'Minimercado', ferreteria: 'Ferretería', ropa: 'Tienda de ropa', libreria: 'Librería',
  farmacia: 'Farmacia', clinica: 'Clínica', consultorio: 'Consultorio', laboratorio: 'Laboratorio', optica: 'Óptica',
  hotel: 'Hotel pequeño', parador: 'Parador', tours: 'Tours', autos: 'Alquiler de autos',
};
export const etiquetaRubro = (rubro: Rubro): string => ETIQUETAS_RUBRO[rubro];

const ETIQUETAS_ALERTA: Record<Alerta['tipo'], string> = {
  caida_ventas: 'Caída de ventas',
  cobertura_baja: 'Cobertura de cuota baja',
  conciliacion: 'Diferencia en conciliación',
  pagos_atrasados: 'Pagos atrasados',
};
export const etiquetaTipoAlerta = (tipo: Alerta['tipo']): string => ETIQUETAS_ALERTA[tipo];

const ETIQUETAS_ESTADO: Record<Estado, string> = { ok: 'Estable', atencion: 'Atención', riesgo: 'Riesgo' };
export const etiquetaEstado = (estado: Estado): string => ETIQUETAS_ESTADO[estado];

export type Explicacion = { titulo: string; detalle: string[] };

function lineaConciliacion(lunes: FechaISO, origen: string, c: Comparacion): string {
  const pct = c.faltante === null ? '' : `, ${formatearPorcentaje(c.faltante)}`;
  return (
    `Semana del ${formatearFechaLarga(lunes)}, ${origen}: depositó ${formatearCentavos(c.depositado)} ` +
    `de ${formatearCentavos(c.esperado)} esperado (faltó ${formatearCentavos(c.diferencia)}${pct})`
  );
}

// Un renglón por origen marcado, para que se vea cuál falló (D9). Si solo el total supera el umbral, uno del total.
function origenesMarcados(s: SemanaConciliada): { origen: string; c: Comparacion }[] {
  const origenes = [
    { origen: 'efectivo', c: s.efectivo },
    { origen: 'tarjetas', c: s.tarjetas },
    { origen: 'cripto', c: s.cripto },
  ].filter(({ c }) => c.marcada);
  if (origenes.length === 0) return s.total.marcada ? [{ origen: 'total', c: s.total }] : [];
  return origenes;
}

const lineasDeSemana = (s: SemanaConciliada): string[] => origenesMarcados(s).map(({ origen, c }) => lineaConciliacion(s.lunes, origen, c));

export type FilaConciliacion = { semana: string; origen: string; depositado: string; esperado: string; faltante: string; pct: string };

/** Lo mismo que el detalle de la alerta de conciliación, pero en columnas para una tabla alineada (D48). */
export function filasConciliacion(alerta: Extract<Alerta, { tipo: 'conciliacion' }>): FilaConciliacion[] {
  return alerta.evidencia.semanas.flatMap((s) => origenesMarcados(s).map(({ origen, c }) => ({
    semana: formatearFechaLarga(s.lunes),
    origen: origen.charAt(0).toUpperCase() + origen.slice(1),
    depositado: formatearCentavos(c.depositado),
    esperado: formatearCentavos(c.esperado),
    faltante: formatearCentavos(c.diferencia),
    pct: c.faltante === null ? '—' : formatearPorcentaje(c.faltante),
  })));
}

/** Cada alerta explica su número (PLAN sección 3), a partir de su evidencia estructurada. */
export function explicarAlerta(alerta: Alerta): Explicacion {
  switch (alerta.tipo) {
    case 'caida_ventas': {
      const { variacion, ultimos14d, promedioPrevio14d } = alerta.evidencia;
      return {
        titulo: etiquetaTipoAlerta('caida_ventas'),
        detalle: [`bajó ${formatearPorcentaje(variacion)}: ${formatearCentavos(ultimos14d)} vs ${formatearCentavos(promedioPrevio14d)}`],
      };
    }
    case 'cobertura_baja': {
      const { cobertura, ventasSemanales, cuotaSemanal } = alerta.evidencia;
      return {
        titulo: etiquetaTipoAlerta('cobertura_baja'),
        detalle: [`${formatearCobertura(cobertura)}: ventas semanales de ${formatearCentavos(ventasSemanales)} vs cuota de ${formatearCentavos(cuotaSemanal)}`],
      };
    }
    case 'pagos_atrasados': {
      const { cuotasAtrasadas, cuotaSemanal, montoAtrasado } = alerta.evidencia;
      const cuotas = cuotasAtrasadas === 1 ? '1 cuota atrasada' : `${cuotasAtrasadas} cuotas atrasadas`;
      return {
        titulo: etiquetaTipoAlerta('pagos_atrasados'),
        detalle: [`${cuotas}: ${formatearCentavos(montoAtrasado)} sin pagar (cuota semanal de ${formatearCentavos(cuotaSemanal)})`],
      };
    }
    case 'conciliacion':
      return { titulo: etiquetaTipoAlerta('conciliacion'), detalle: alerta.evidencia.semanas.flatMap(lineasDeSemana) };
  }
}

const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

/** Día de la semana como lo da `diaSemana`: 0 = domingo. */
export function nombreDia(dia: number): string {
  const nombre = DIAS[dia];
  if (!Number.isInteger(dia) || nombre === undefined) throw new RangeError(`día de la semana inválido: ${dia}`);
  return nombre;
}

const minuscula = (texto: string): string => texto.charAt(0).toLowerCase() + texto.slice(1);

/** Por qué el comercio está en su estado: nombra solo las alertas de la peor severidad, que son las que lo fijan (D12). */
export function fraseEstado(alertas: readonly Alerta[]): string {
  if (alertas.length === 0) return 'Sin alertas activas.';
  const peor = alertas.some((a) => a.severidad === 'riesgo') ? 'riesgo' : 'atencion';
  const nombres = alertas.filter((a) => a.severidad === peor).map((a) => minuscula(etiquetaTipoAlerta(a.tipo)));
  const lista = nombres.length === 1 ? nombres[0]! : `${nombres.slice(0, -1).join(', ')} y ${nombres[nombres.length - 1]}`;
  return `Por ${lista}.`;
}

/** Chip de cuotas del préstamo: verde si está al día; 1 atrasada es Atención y 2 o más Riesgo, como la alerta (D30). */
export function estadoCuotas(atrasadas: number): { texto: string; estado: Estado } {
  if (atrasadas <= 0) return { texto: 'Al día', estado: 'ok' };
  return { texto: atrasadas === 1 ? '1 cuota atrasada' : `${atrasadas} cuotas atrasadas`, estado: atrasadas >= 2 ? 'riesgo' : 'atencion' };
}

export const textoCuotas = (pagadas: number, total: number): string => `${pagadas} de ${total} cuotas`;

const MESES_LARGOS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

/** '2026-11' -> "noviembre 2026". */
export function nombreMes(mes: string): string {
  const [anio, numero] = mes.split('-');
  const nombre = MESES_LARGOS[Number(numero) - 1];
  if (nombre === undefined || !/^\d{4}$/.test(anio ?? '')) throw new RangeError(`mes inválido: ${mes}`);
  return `${nombre} ${anio}`;
}

/** Hash de transacción abreviado para la pantalla: el prefijo 0x más 6 caracteres y los últimos 6 (D84). El completo va en el `title`. */
export function abreviarHash(hash: string): string {
  return hash.length <= 14 ? hash : `${hash.slice(0, 8)}…${hash.slice(-6)}`;
}

// Textos del detalle que se ven igual en la pantalla y en el PDF del informe (D42, D124).

export type TextoRenovacion = { tono: 'ok' | 'atencion' | 'neutro'; texto: string; detalle: string; motivos: string[] };

/** El veredicto de renovación de un préstamo (quien llama ya trató el caso sin préstamo). */
export function textoRenovacion(r: Pick<Renovacion, 'candidato' | 'yaElegible' | 'fechaElegible' | 'umbralPct' | 'motivos'>): TextoRenovacion {
  if (r.candidato) return { tono: 'ok', texto: 'Candidato a renovar', detalle: 'Puede volver a aplicar y no tiene alertas: conviene llamarlo para ofrecerle un préstamo.', motivos: [] };
  if (r.yaElegible) return { tono: 'atencion', texto: 'Puede aplicar, no recomendado', detalle: 'Tiene alertas activas.', motivos: r.motivos.map(etiquetaTipoAlerta) };
  return { tono: 'neutro', texto: 'Todavía no puede volver a aplicar', detalle: `Cruza el ${r.umbralPct}% pagado el ${formatearFechaLarga(r.fechaElegible!)}.`, motivos: [] };
}

export const TITULO_ESTIMACION = 'Estimación, no una garantía.';

/** `hasta` es el último día de las semanas usadas. Con temporada (D134) la nombra y ya no dice que la ignora. */
export const notaEstimacion = (hasta: FechaISO, temporada: Temporada | null = null): string =>
  `${temporada === null ? '' : `${temporada.nota}. `}Promedio de las últimas 4 semanas con más peso en las recientes (4-3-2-1); el rango es la peor y la mejor de las últimas 8 (hasta ${formatearFechaLarga(hasta)}). No considera tendencia${temporada === null ? ', estacionalidad' : ''} ni feriados.`;

export function notaConciliacion(pendiente: { efectivo: Centavos; tarjetas: Centavos }, cripto: boolean): string {
  const nota = `Pendiente de depositar, todavía sin vencer (no es una diferencia): efectivo ${formatearCentavos(pendiente.efectivo)}, tarjetas ${formatearCentavos(pendiente.tarjetas)}. En rojo, faltante de más de 5%. Diferencias menores a $1.00 se consideran iguales (redondeo de comisión).`;
  return cripto ? `${nota} Cripto (simulado): no se espera en el banco; se compara lo vendido en USDC/USDT con lo recibido en la billetera del comercio, y el Total es solo de banco.` : nota;
}
