// Máximo un mensaje por cliente por día (D87). Lógica pura.
//
// Varios agentes pueden querer escribirle el mismo día al mismo comercio (el informe mensual y la cobranza, por ejemplo). Esta regla vive
// en un solo lugar: la bandeja muestra, aprueba y envía UN mensaje por cliente y día, con las partes de todos los agentes que coinciden.
// Si el cliente ya recibió un mensaje ese día, lo nuevo se pospone (queda en la actividad), no se manda por segunda vez.

import type { FechaISO } from '../domain/types.ts';
import type { AgenteId } from './agentes.ts';
import type { Mes } from './analisis.ts';
import { PARTES, type ItemBandeja, type ParteMensaje } from './bandeja.ts';
import type { GuardadosPorComercio } from './centralEnvios.ts';
import type { CanalEnvio } from './envios.ts';

export type MensajeDelDia = {
  clienteId: string;
  fecha: FechaISO;
  canal: CanalEnvio;
  /** Sin repetidas, en el orden fijo de `PARTES`. */
  partes: ParteMensaje[];
  /** El mes del informe mensual, si lo lleva. */
  mes: Mes | null;
  agentes: AgenteId[];
  /** Los ids de la bandeja que este mensaje reúne: aprobarlo resuelve todos. */
  origenes: string[];
  titulo: string;
  resumen: string;
};

/** Los pendientes de cliente reunidos en un mensaje por cliente y día. Lo resuelto y lo que no es de un comercio no entra. */
export function unificarPorClienteYDia(items: readonly ItemBandeja[]): MensajeDelDia[] {
  const grupos = new Map<string, ItemBandeja[]>();
  for (const i of items) {
    if (i.estado !== 'pendiente' || i.clienteId === null) continue;
    const clave = `${i.clienteId}|${i.fecha}`;
    grupos.set(clave, [...(grupos.get(clave) ?? []), i]);
  }
  return [...grupos.values()].map((grupo): MensajeDelDia => {
    const primero = grupo[0]!;
    const delInforme = grupo.find((i) => i.partes.includes('informe_mensual'));
    const partes = PARTES.filter((p) => grupo.some((i) => i.partes.includes(p)));
    return {
      clienteId: primero.clienteId!, fecha: primero.fecha,
      // El canal es el que eligió el comercio para su informe mensual; sin informe, el del primer agente.
      canal: (delInforme ?? primero).canal,
      partes, mes: delInforme?.mes ?? null,
      agentes: [...new Set(grupo.map((i) => i.agente))],
      origenes: grupo.map((i) => i.id),
      titulo: primero.titulo,
      resumen: grupo.map((i) => i.resumen).join(' + '),
    };
  });
}

/** Los clientes a los que ya se les envió algo en `fecha`: por el informe mensual o por un ítem aprobado de la bandeja. */
export function clientesConEnvioDelDia(guardados: GuardadosPorComercio, items: readonly ItemBandeja[], fecha: FechaISO): Set<string> {
  const ids = new Set<string>();
  for (const [clienteId, g] of Object.entries(guardados)) {
    if (g.historial.some((e) => e.estado === 'enviado_simulado' && e.fecha === fecha)) ids.add(clienteId);
  }
  for (const i of items) if (i.estado === 'aprobado' && i.fecha === fecha && i.clienteId !== null) ids.add(i.clienteId);
  return ids;
}

export type PlanDeEnvios = { agregar: ItemBandeja[]; repetidos: ItemBandeja[]; pospuestos: ItemBandeja[] };

/**
 * Qué hacer con lo que un agente quiere agregar a la bandeja: agregarlo, descartarlo por repetido (simular dos veces no duplica)
 * o posponerlo porque ese cliente ya recibió un mensaje ese día. Lo que no es de un comercio solo se compara por id.
 */
export function planearEnvios(candidatos: readonly ItemBandeja[], existentes: readonly ItemBandeja[], enviadosHoy: ReadonlySet<string>): PlanDeEnvios {
  const plan: PlanDeEnvios = { agregar: [], repetidos: [], pospuestos: [] };
  const ids = new Set(existentes.map((i) => i.id));
  for (const c of candidatos) {
    if (ids.has(c.id)) plan.repetidos.push(c);
    else if (c.clienteId !== null && enviadosHoy.has(c.clienteId)) plan.pospuestos.push(c);
    else {
      plan.agregar.push(c);
      ids.add(c.id);
    }
  }
  return plan;
}
