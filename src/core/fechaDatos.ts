// Fecha de los datos (D83): qué días se pueden elegir, cómo se lee ?fecha= y cómo se arma el calendario del selector.
// Funciones puras: el último día cargado y el primero vienen de los providers y entran por parámetro (D2).

import { diaSemana, sumarDias } from '../domain/fechas.ts';
import type { FechaISO } from '../domain/types.ts';

/** Con menos días de historia ni la cobertura de cuota (28 días) tiene de dónde salir: antes de eso no se ofrece la fecha. */
export const DIAS_MINIMOS_DE_HISTORIA = 28;

/** Encabezado interno por el que el proxy le pasa a las páginas el valor crudo de ?fecha=. */
export const ENCABEZADO_FECHA = 'x-fecha-datos';

export type RangoDatos = { desde: FechaISO; hasta: FechaISO };
/** La fecha de los datos que se está viendo y el rango que se puede elegir: lo que necesita el selector. */
export type FechasDeDatos = RangoDatos & { fecha: FechaISO };

export type Celda = { fecha: FechaISO; dia: number; habilitada: boolean };

/** Del primer día con 28 días de historia al último día cargado. */
export function fechasHabilitadas(primerDia: FechaISO, ultimoDia: FechaISO, minimo: number = DIAS_MINIMOS_DE_HISTORIA): RangoDatos {
  const desde = sumarDias(primerDia, minimo - 1);
  return { desde: desde > ultimoDia ? ultimoDia : desde, hasta: ultimoDia };
}

/** Texto "YYYY-MM-DD" que existe en el calendario (no acepta 2026-02-30 ni 2026-11-3). */
export function esFechaReal(texto: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(texto) && !Number.isNaN(Date.parse(`${texto}T00:00:00Z`)) && sumarDias(texto, 0) === texto;
}

export const fechaHabilitada = (fecha: FechaISO, rango: RangoDatos): boolean => esFechaReal(fecha) && fecha >= rango.desde && fecha <= rango.hasta;

/** Lee ?fecha=. Un valor que no es fecha (o viene repetido) cae en el último día; uno fuera del rango se acerca al borde. */
export function fechaDesdeConsulta(valor: string | readonly string[] | undefined | null, rango: RangoDatos): FechaISO {
  if (typeof valor !== 'string' || !esFechaReal(valor)) return rango.hasta;
  return valor < rango.desde ? rango.desde : valor > rango.hasta ? rango.hasta : valor;
}

const mesDe = (fecha: FechaISO): string => fecha.slice(0, 7);
const primerDiaDe = (mes: string): FechaISO => `${mes}-01`;
const mesSiguiente = (mes: string): string => mesDe(sumarDias(primerDiaDe(mes), 31));
const mesAnterior = (mes: string): string => mesDe(sumarDias(primerDiaDe(mes), -1));
const ultimoDiaDe = (mes: string): FechaISO => sumarDias(primerDiaDe(mesSiguiente(mes)), -1);

export const mesDeFecha = mesDe;
export const mesAnteriorDe = mesAnterior;
export const mesSiguienteDe = mesSiguiente;

/** Semanas de domingo a sábado; `null` rellena lo que no es del mes. */
export function celdasDelMes(mes: string, rango: RangoDatos): (Celda | null)[][] {
  const inicio = primerDiaDe(mes);
  const dias = Number(ultimoDiaDe(mes).slice(8));
  const celdas: (Celda | null)[] = Array.from({ length: diaSemana(inicio) }, () => null);
  for (let d = 1; d <= dias; d++) {
    const fecha = sumarDias(inicio, d - 1);
    celdas.push({ fecha, dia: d, habilitada: fechaHabilitada(fecha, rango) });
  }
  while (celdas.length % 7 !== 0) celdas.push(null);
  return Array.from({ length: celdas.length / 7 }, (_, i) => celdas.slice(i * 7, i * 7 + 7));
}

export const mesAnteriorHabilitado = (mes: string, rango: RangoDatos): boolean => ultimoDiaDe(mesAnterior(mes)) >= rango.desde;
export const mesSiguienteHabilitado = (mes: string, rango: RangoDatos): boolean => primerDiaDe(mesSiguiente(mes)) <= rango.hasta;

const acotar = (fecha: FechaISO, rango: RangoDatos): FechaISO => (fecha < rango.desde ? rango.desde : fecha > rango.hasta ? rango.hasta : fecha);

/** Misma posición un mes antes o después; si ese mes no tiene ese día cae en su último día. */
function desplazarMes(fecha: FechaISO, meses: 1 | -1): FechaISO {
  const mes = meses === 1 ? mesSiguiente(mesDe(fecha)) : mesAnterior(mesDe(fecha));
  const ultimo = ultimoDiaDe(mes);
  const candidata = `${mes}-${fecha.slice(8)}`;
  return candidata > ultimo ? ultimo : candidata;
}

/** A dónde va el foco con una tecla del calendario; null si la tecla no mueve. El resultado siempre está dentro del rango. */
export function moverFoco(fecha: FechaISO, tecla: string, rango: RangoDatos): FechaISO | null {
  switch (tecla) {
    case 'ArrowLeft': return acotar(sumarDias(fecha, -1), rango);
    case 'ArrowRight': return acotar(sumarDias(fecha, 1), rango);
    case 'ArrowUp': return acotar(sumarDias(fecha, -7), rango);
    case 'ArrowDown': return acotar(sumarDias(fecha, 7), rango);
    case 'Home': return acotar(sumarDias(fecha, -diaSemana(fecha)), rango);
    case 'End': return acotar(sumarDias(fecha, 6 - diaSemana(fecha)), rango);
    case 'PageUp': return acotar(desplazarMes(fecha, -1), rango);
    case 'PageDown': return acotar(desplazarMes(fecha, 1), rango);
    default: return null;
  }
}

/** Pone ?fecha= en un enlace interno (o la saca si es el último día o no hay fecha), sin tocar los demás parámetros ni el #. */
export function conFechaEnHref(href: string, fecha: FechaISO | null, ultimoDia: FechaISO): string {
  const [sinHash = '', ...resto] = href.split('#');
  const hash = resto.length === 0 ? '' : `#${resto.join('#')}`;
  const [ruta = '', consulta = ''] = sinHash.split('?');
  const partes = consulta.split('&').filter((p) => p !== '' && !p.startsWith('fecha='));
  if (fecha !== null && fecha !== ultimoDia) partes.push(`fecha=${fecha}`);
  return `${ruta}${partes.length === 0 ? '' : `?${partes.join('&')}`}${hash}`;
}
