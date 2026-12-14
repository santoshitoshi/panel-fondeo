// Aritmética de fechas 'YYYY-MM-DD'. Todo en UTC para que no dependa de la zona horaria de la máquina.

import type { FechaISO } from './types.ts';

const aUTC = (fecha: FechaISO) => new Date(`${fecha}T00:00:00Z`);

export function sumarDias(fecha: FechaISO, n: number): FechaISO {
  const d = aUTC(fecha);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** 0 = domingo, 1 = lunes, ... 6 = sábado. */
export function diaSemana(fecha: FechaISO): number {
  return aUTC(fecha).getUTCDay();
}

/** Lunes de la semana lunes-domingo que contiene la fecha. */
export function lunesDeSemana(fecha: FechaISO): FechaISO {
  return sumarDias(fecha, -((diaSemana(fecha) + 6) % 7));
}

/** Días de calendario de `desde` a `hasta`; negativo si `hasta` es anterior. */
export function diasEntre(desde: FechaISO, hasta: FechaISO): number {
  return Math.round((aUTC(hasta).getTime() - aUTC(desde).getTime()) / 86_400_000);
}
