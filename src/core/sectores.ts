// Sectores (D54): agrupan los subrubros. Funciones puras; el sector sale del subrubro, no se guarda en el cliente.

import type { Centavos, Rubro, Sector } from '../domain/types.ts';
import { ordenarCartera, type FilaCartera } from './cartera.ts';
import { RUBROS, type OrdenComercios } from './rubros.ts';

/** En el orden alfabético de sus nombres: es el de la barra lateral y la grilla de Inicio (D86). */
export const SECTORES: readonly Sector[] = ['agropecuario', 'comercio-y-servicios', 'gastronomia', 'salud', 'turismo'];

const SECTOR_DE_RUBRO: Record<Rubro, Sector> = {
  ganaderia: 'agropecuario', restaurante: 'gastronomia', lavadero: 'comercio-y-servicios', salon: 'comercio-y-servicios',
  colmado: 'comercio-y-servicios', minimercado: 'comercio-y-servicios', ferreteria: 'comercio-y-servicios', ropa: 'comercio-y-servicios', libreria: 'comercio-y-servicios',
  farmacia: 'salud', clinica: 'salud', consultorio: 'salud', laboratorio: 'salud', optica: 'salud',
  hotel: 'turismo', parador: 'turismo', tours: 'turismo', autos: 'turismo',
};
const ETIQUETAS_SECTOR: Record<Sector, string> = {
  agropecuario: 'Agropecuario', 'comercio-y-servicios': 'Comercio y servicios', gastronomia: 'Gastronomía', salud: 'Salud', turismo: 'Turismo y hospedaje',
};

export const sectorDeRubro = (rubro: Rubro): Sector => SECTOR_DE_RUBRO[rubro];
export const etiquetaSector = (sector: Sector): string => ETIQUETAS_SECTOR[sector];

/** Valida el sector que llega por la URL. */
export function esSector(texto: string | null | undefined): texto is Sector {
  return SECTORES.some((s) => s === texto);
}

/** Subrubros de un sector, en el orden de `RUBROS`. */
export const subrubrosDeSector = (sector: Sector): Rubro[] => RUBROS.filter((r) => SECTOR_DE_RUBRO[r] === sector);

/** Los subrubros del sector que tienen al menos un comercio: son los chips de la pantalla de Sector (D86). */
export const subrubrosConComercios = (filas: readonly FilaCartera[], sector: Sector): Rubro[] =>
  subrubrosDeSector(sector).filter((r) => filas.some((f) => f.rubro === r));

/** El filtro vive en la URL: solo vale un subrubro de ese sector; cualquier otra cosa es "Todos" (null). */
export function subrubroDesdeTexto(texto: string | null | undefined, sector: Sector): Rubro | null {
  return subrubrosDeSector(sector).find((r) => r === texto) ?? null;
}

export type ResumenSector = {
  sector: Sector; comercios: number; riesgo: number; atencion: number; ok: number;
  montoPrestado: Centavos; saldoPorCobrar: Centavos; candidatos: number;
};

/** Un resumen por cada sector que tiene comercios, ordenados alfabéticamente por su nombre. */
export function resumirSectores(filas: readonly FilaCartera[]): ResumenSector[] {
  const porSector = new Map<Sector, ResumenSector>();
  for (const fila of filas) {
    const sector = sectorDeRubro(fila.rubro);
    const resumen = porSector.get(sector) ?? { sector, comercios: 0, riesgo: 0, atencion: 0, ok: 0, montoPrestado: 0, saldoPorCobrar: 0, candidatos: 0 };
    resumen.comercios++;
    resumen[fila.estado]++;
    resumen.montoPrestado += fila.montoPrestamo;
    resumen.saldoPorCobrar += fila.saldo;
    if (fila.candidatoRenovar) resumen.candidatos++;
    porSector.set(sector, resumen);
  }
  return [...porSector.values()].sort((a, b) => etiquetaSector(a.sector).localeCompare(etiquetaSector(b.sector), 'es'));
}

/**
 * Los comercios de un sector, o solo los de un subrubro (null = todos). Peor a mejor es el orden de la cartera
 * (D12); mejor a peor es el inverso; alfabético ignora los acentos y desempata por id.
 */
export function comerciosDeSector(filas: readonly FilaCartera[], sector: Sector, subrubro: Rubro | null, orden: OrdenComercios): FilaCartera[] {
  const del = filas.filter((f) => sectorDeRubro(f.rubro) === sector && (subrubro === null || f.rubro === subrubro));
  switch (orden) {
    case 'peor':
      return ordenarCartera(del);
    case 'mejor':
      return ordenarCartera(del).reverse();
    case 'alfabetico':
      return del.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es') || a.clienteId.localeCompare(b.clienteId));
  }
}

export type KpisSector = { comercios: number; montoPrestado: Centavos; saldoPorCobrar: Centavos; enRiesgo: number; candidatos: number };

/** Franja de KPI de la pantalla de sector (D57): siempre del sector entero, el filtro de subrubro no la cambia. */
export function kpisDeSector(filas: readonly FilaCartera[], sector: Sector): KpisSector {
  const kpis: KpisSector = { comercios: 0, montoPrestado: 0, saldoPorCobrar: 0, enRiesgo: 0, candidatos: 0 };
  for (const f of filas) {
    if (sectorDeRubro(f.rubro) !== sector) continue;
    kpis.comercios++;
    kpis.montoPrestado += f.montoPrestamo;
    kpis.saldoPorCobrar += f.saldo;
    if (f.estado === 'riesgo') kpis.enRiesgo++;
    if (f.candidatoRenovar) kpis.candidatos++;
  }
  return kpis;
}
