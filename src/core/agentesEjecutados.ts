// Qué agentes se ejecutaron en una fecha de datos (D106), estén encendidos o apagados. Lógica pura.

import type { FechaISO } from '../domain/types.ts';
import type { AccionActividad } from './actividad.ts';
import { AGENTES, type AgenteId } from './agentes.ts';
import type { AlmacenAgentes, UltimoResultado } from './almacenAgentes.ts';
import type { GuardadosPorComercio } from './centralEnvios.ts';

/** Lo que solo anota una ejecución. Aprobar o rechazar no ejecuta ningún agente. */
const DE_EJECUCION: readonly AccionActividad[] = ['preparado', 'pospuesto', 'tarea_analista', 'entregado'];

/** Deja el último resultado del agente y, si no falló, la fecha en que se ejecutó. No modifica el almacén que recibe. */
export function aplicarEjecucion(almacen: AlmacenAgentes, agente: AgenteId, ultimo: UltimoResultado): AlmacenAgentes {
  const ultimos = { ...almacen.ultimos, [agente]: ultimo };
  const fechas = almacen.ejecuciones[agente] ?? [];
  if (ultimo.tono === 'error' || fechas.includes(ultimo.fecha)) return { ...almacen, ultimos };
  return { ...almacen, ultimos, ejecuciones: { ...almacen.ejecuciones, [agente]: [...fechas, ultimo.fecha] } };
}

/**
 * En el orden del catálogo. Además de las fechas anotadas mira el último resultado y la actividad (lo guardado antes de D106) y el
 * historial del informe mensual por comercio, que también se llena desde la Central y desde cada comercio.
 */
export function agentesEjecutados(almacen: AlmacenAgentes, guardados: GuardadosPorComercio, fecha: FechaISO): AgenteId[] {
  return AGENTES.filter((agente) => {
    const ultimo = almacen.ultimos[agente];
    return (almacen.ejecuciones[agente]?.includes(fecha) ?? false)
      || (ultimo?.fecha === fecha && ultimo.tono !== 'error')
      || almacen.actividad.some((r) => r.agente === agente && r.fecha === fecha && DE_EJECUCION.includes(r.accion))
      || (agente === 'informe_cliente' && Object.values(guardados).some((g) => g.historial.some((e) => e.fecha === fecha)));
  });
}
