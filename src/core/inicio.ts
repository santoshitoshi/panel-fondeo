// Tablero de Inicio: KPI de la cartera y las tres listas (requieren atención, candidatos, próximos pagos). Funciones puras.

import type { Centavos, FechaISO, Sector } from '../domain/types.ts';
import { sumarDias } from '../domain/fechas.ts';
import type { Alerta } from './alertas.ts';
import { ordenarCartera, type FilaCartera } from './cartera.ts';
import { etiquetaSector, SECTORES, sectorDeRubro } from './sectores.ts';

export type KpisCartera = { montoPrestado: Centavos; saldoPorCobrar: Centavos; cobradoMes: Centavos; cuotasAtrasadas: number; candidatos: number };

export function kpisDeCartera(filas: readonly FilaCartera[]): KpisCartera {
  const kpis: KpisCartera = { montoPrestado: 0, saldoPorCobrar: 0, cobradoMes: 0, cuotasAtrasadas: 0, candidatos: 0 };
  for (const f of filas) {
    kpis.montoPrestado += f.montoPrestamo;
    kpis.saldoPorCobrar += f.saldo;
    kpis.cobradoMes += f.cobradoMes;
    kpis.cuotasAtrasadas += f.cuotasAtrasadas;
    if (f.candidatoRenovar) kpis.candidatos++;
  }
  return kpis;
}

export type ComercioEnRiesgo = { clienteId: string; nombre: string; sector: Sector; motivos: Alerta['tipo'][] };

/** Los comercios en Riesgo, peor primero (D12). El motivo son sus alertas de Riesgo, no las de Atención. */
export function requierenAtencion(filas: readonly FilaCartera[]): ComercioEnRiesgo[] {
  return ordenarCartera(filas.filter((f) => f.estado === 'riesgo')).map((f) => ({
    clienteId: f.clienteId,
    nombre: f.nombre,
    sector: sectorDeRubro(f.rubro),
    motivos: f.alertas.filter((a) => a.severidad === 'riesgo').map((a) => a.tipo),
  }));
}

export type Candidato = { clienteId: string; nombre: string; fraccionPagada: number };

/** Los candidatos a renovar (D31), el que más pagó primero; desempate por nombre. */
export function candidatosRenovar(filas: readonly FilaCartera[]): Candidato[] {
  return filas
    .filter((f) => f.candidatoRenovar)
    .map((f) => ({ clienteId: f.clienteId, nombre: f.nombre, fraccionPagada: f.fraccionPagada }))
    .sort((a, b) => b.fraccionPagada - a.fraccionPagada || a.nombre.localeCompare(b.nombre, 'es'));
}

export type PagoProximo = { clienteId: string; nombre: string; fecha: FechaISO; monto: Centavos; cuotasAtrasadas: number };

/** Cuotas que vencen después del corte y hasta `dias` días más (el último día cuenta), la más cercana primero. */
export function proximosPagos(filas: readonly FilaCartera[], corte: FechaISO, dias = 7): PagoProximo[] {
  const limite = sumarDias(corte, dias);
  return filas
    .flatMap((f) => (f.proximoPago !== null && f.proximoPago > corte && f.proximoPago <= limite
      ? [{ clienteId: f.clienteId, nombre: f.nombre, fecha: f.proximoPago, monto: f.montoProximoPago, cuotasAtrasadas: f.cuotasAtrasadas }]
      : []))
    .sort((a, b) => a.fecha.localeCompare(b.fecha) || a.nombre.localeCompare(b.nombre, 'es'));
}

/** Los primeros `cuantos` elementos y el resto (para "Ver todos (N más)"). */
export function dividirLista<T>(items: readonly T[], cuantos: number): { visibles: T[]; resto: T[] } {
  return { visibles: items.slice(0, cuantos), resto: items.slice(cuantos) };
}

export type DetalleKpis = { prestamos: number; comerciosAtrasados: number; candidatosPorSector: Record<Sector, number> };

/** Lo que acompaña a las KPI de Inicio: cuántos préstamos, cuántos comercios con cuotas atrasadas y los candidatos de cada sector. */
export function detalleKpis(filas: readonly FilaCartera[]): DetalleKpis {
  const candidatosPorSector = Object.fromEntries(SECTORES.map((s) => [s, 0])) as Record<Sector, number>;
  for (const f of filas) if (f.candidatoRenovar) candidatosPorSector[sectorDeRubro(f.rubro)]++;
  return { prestamos: filas.length, comerciosAtrasados: filas.filter((f) => f.cuotasAtrasadas > 0).length, candidatosPorSector };
}

export const textoPrestamos = (n: number): string => `${n} ${n === 1 ? 'préstamo' : 'préstamos'}`;

export const textoComerciosAtrasados = (n: number): string => (n === 0 ? 'ningún comercio atrasado' : `en ${n} ${n === 1 ? 'comercio' : 'comercios'}`);

/** "1 por sector" si todos tienen la misma cantidad; si solo uno tiene más, "2 en X, 1 en los demás" (D98); si no, el desglose. */
export function textoCandidatosPorSector(porSector: Record<Sector, number>): string {
  const cantidades = SECTORES.map((s) => porSector[s]);
  if (cantidades.every((c) => c === 0)) return 'ninguno por ahora';
  if (cantidades.every((c) => c === cantidades[0])) return `${cantidades[0]} por sector`;
  const base = Math.min(...cantidades);
  const [mayor, ...otros] = SECTORES.filter((s) => porSector[s] > base);
  if (base > 0 && mayor !== undefined && otros.length === 0) return `${porSector[mayor]} en ${etiquetaSector(mayor)}, ${base} en los demás`;
  return SECTORES.filter((s) => porSector[s] > 0).map((s) => `${porSector[s]} ${etiquetaSector(s)}`).join(' · ');
}
