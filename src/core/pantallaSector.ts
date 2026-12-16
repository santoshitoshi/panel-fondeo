// Pantalla de Sector (D97): líneas al pie de las KPI, mini tendencias, búsqueda por nombre y la URL de sus filtros. Funciones puras.

import type { Centavos, FechaISO, Rubro, Sector } from '../domain/types.ts';
import type { Alerta } from './alertas.ts';
import type { FilaCartera } from './cartera.ts';
import { saldosSemanales, type PrestamoConPagos } from './cobranza.ts';
import { formatearCentavos, etiquetaTipoAlerta } from './formato.ts';
import { promedioMovil } from './grafico.ts';
import type { PuntoDiario } from './metricas.ts';
import type { OrdenComercios } from './rubros.ts';
import { sectorDeRubro } from './sectores.ts';
import { temporadaDeSector } from './estacionalidad.ts';
import type { Proyeccion } from './proyeccion.ts';

/** Semanas de la mini línea del saldo, las mismas que en Inicio. */
export const SEMANAS_SALDO_SECTOR = 8;
/** Días de la mini línea de ventas de cada tarjeta. */
export const DIAS_TENDENCIA_VENTAS = 30;
const VENTANA_PROMEDIO = 7;
const LARGO_BUSQUEDA = 80;
const NOMBRES_A_LA_VISTA = 2;
/** Orden de desempate: el de las reglas de alertas. */
const TIPOS: readonly Alerta['tipo'][] = ['caida_ventas', 'cobertura_baja', 'conciliacion', 'pagos_atrasados'];

export type DetalleSector = {
  riesgo: number; atencion: number; promedioPrestado: Centavos;
  /** La alerta de severidad Riesgo que más se repite en el sector; null sin ninguna. */
  motivoPrincipal: Alerta['tipo'] | null;
  /** Nombres de los candidatos a renovar, en orden alfabético. */
  candidatos: string[];
};

export function detalleKpisSector(filas: readonly FilaCartera[], sector: Sector): DetalleSector {
  const del = filas.filter((f) => sectorDeRubro(f.rubro) === sector);
  const motivos = del.flatMap((f) => f.alertas.filter((a) => a.severidad === 'riesgo').map((a) => a.tipo));
  const veces = (tipo: Alerta['tipo']) => motivos.filter((m) => m === tipo).length;
  const principal = TIPOS.reduce((mejor, tipo) => (veces(tipo) > veces(mejor) ? tipo : mejor));
  return {
    riesgo: del.filter((f) => f.estado === 'riesgo').length,
    atencion: del.filter((f) => f.estado === 'atencion').length,
    promedioPrestado: del.length === 0 ? 0 : Math.round(del.reduce((suma, f) => suma + f.montoPrestamo, 0) / del.length),
    motivoPrincipal: veces(principal) === 0 ? null : principal,
    candidatos: del.filter((f) => f.candidatoRenovar).map((f) => f.nombre).sort((a, b) => a.localeCompare(b, 'es')),
  };
}

export const textoEstados = (riesgo: number, atencion: number): string => `${riesgo} en Riesgo · ${atencion} en Atención`;
export const textoPromedio = (promedio: Centavos, comercios: number): string => (comercios === 0 ? 'Sin préstamos' : `Promedio ${formatearCentavos(promedio)} por comercio`);
export const textoMotivo = (motivo: Alerta['tipo'] | null): string => (motivo === null ? 'Ningún comercio en Riesgo' : `Motivo principal: ${etiquetaTipoAlerta(motivo)}`);

/** "A", "A y B" o "A, B y 2 más". */
export function textoCandidatos(nombres: readonly string[]): string {
  if (nombres.length === 0) return 'Ninguno por ahora';
  if (nombres.length === 1) return nombres[0]!;
  if (nombres.length === NOMBRES_A_LA_VISTA) return nombres.join(' y ');
  return `${nombres.slice(0, NOMBRES_A_LA_VISTA).join(', ')} y ${nombres.length - NOMBRES_A_LA_VISTA} más`;
}

/** Ventas semanales estimadas del sector (D134): la suma de sus comercios. null si ninguno tiene proyección. */
export function proyeccionDeSector(
  clientes: readonly { rubro: Rubro; proyeccion: Pick<Proyeccion, 'ventasSemanales'> | null }[], sector: Sector,
): { semanal: Centavos | null; nota: string | null } {
  const estimados = clientes.filter((c) => sectorDeRubro(c.rubro) === sector).flatMap((c) => (c.proyeccion === null ? [] : [c.proyeccion.ventasSemanales.central]));
  return { semanal: estimados.length === 0 ? null : estimados.reduce((suma, v) => suma + v, 0), nota: temporadaDeSector(sector)?.nota ?? null };
}

/** Saldo por cobrar del sector al cierre de cada una de las últimas semanas, la más vieja primero. */
export function saldosDeSector(clientes: readonly (PrestamoConPagos & { rubro: Rubro })[], sector: Sector, corte: FechaISO, semanas: number = SEMANAS_SALDO_SECTOR): Centavos[] {
  return saldosSemanales(clientes.filter((c) => sectorDeRubro(c.rubro) === sector), corte, semanas);
}

/**
 * La mini línea de ventas de cada tarjeta: el promedio móvil de 7 días en cada uno de los últimos 30, para que se vea la tendencia y no el
 * vaivén de la semana. Solo cuentan los días con datos: los anteriores vienen en cero y dibujarían una subida que no existió.
 */
export function tendenciaVentas(serie: readonly PuntoDiario[], diasDeHistoria: number): Centavos[] {
  const conDatos = serie.slice(Math.max(0, serie.length - diasDeHistoria));
  return promedioMovil(conDatos, VENTANA_PROMEDIO).filter((p): p is Centavos => p !== null).slice(-DIAS_TENDENCIA_VENTAS);
}

const normalizar = (texto: string): string => texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();

export const coincideNombre = (nombre: string, busqueda: string): boolean => normalizar(nombre).includes(normalizar(busqueda));

/** El valor de ?q=: un solo texto, recortado. */
export const leerBusqueda = (valor: string | readonly string[] | null | undefined): string => (typeof valor === 'string' ? valor.slice(0, LARGO_BUSQUEDA) : '');

/** Consulta de la pantalla de sector: "Todos", el orden alfabético y la búsqueda vacía se omiten. */
export function consultaSector({ subrubro, orden, q }: { subrubro: Rubro | null; orden: OrdenComercios; q: string }): string {
  const consulta = new URLSearchParams();
  if (subrubro) consulta.set('subrubro', subrubro);
  if (orden !== 'alfabetico') consulta.set('orden', orden);
  if (q !== '') consulta.set('q', q);
  return `?${consulta.toString()}`;
}
