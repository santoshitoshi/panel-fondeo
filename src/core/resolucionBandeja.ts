// La bandeja de aprobación única (D87): qué filas se muestran y qué cambia cuando el servidor confirma una aprobación o un rechazo.
// Lógica pura. Una fila es UN mensaje por cliente y día (con las partes de todos los agentes que coinciden) o el informe al prestamista.

import { nombreDe } from './nombresDemo.ts';
import type { FechaISO } from '../domain/types.ts';
import { registrar, type Persona, type RegistroActividad } from './actividad.ts';
import { esAgente, type AgenteId } from './agentes.ts';
import type { AlmacenAgentes } from './almacenAgentes.ts';
import { itemsDeGuardados, resolverItem, type ItemBandeja, type ParteMensaje } from './bandeja.ts';
import type { GuardadosPorComercio } from './centralEnvios.ts';
import { aprobar, descartarPendiente, type CanalEnvio } from './envios.ts';
import { unificarPorClienteYDia } from './mensajesDelDia.ts';
import { pedidoDeMensaje, type PedidoMensaje } from './pedidoMensaje.ts';

export type FilaBandeja = {
  /** Estable entre lecturas: sirve de `key`. */
  clave: string;
  /** null: el informe al prestamista. */
  clienteId: string | null;
  titulo: string;
  resumen: string;
  agentes: AgenteId[];
  partes: ParteMensaje[];
  canal: CanalEnvio;
  fecha: FechaISO;
  origenes: string[];
  /** Lo que se le manda al servidor al aprobar o rechazar esta fila. */
  pedido: PedidoMensaje;
};

/** Los pendientes de todos los agentes como filas: primero los mensajes a comercios (uno por cliente y día), después lo interno. */
export function filasDeBandeja(items: readonly ItemBandeja[], guardados: GuardadosPorComercio, nombres: Readonly<Record<string, string>>): FilaBandeja[] {
  const mensajes = unificarPorClienteYDia([...items, ...itemsDeGuardados(guardados, nombres)]).map((m): FilaBandeja => ({
    clave: m.origenes.join('+'), clienteId: m.clienteId, titulo: m.titulo, resumen: m.resumen, agentes: m.agentes, partes: m.partes,
    canal: m.canal, fecha: m.fecha, origenes: m.origenes, pedido: pedidoDeMensaje(m),
  }));
  const internos = items.filter((i) => i.estado === 'pendiente' && i.clienteId === null).map((i): FilaBandeja => ({
    clave: i.id, clienteId: null, titulo: i.titulo, resumen: i.resumen, agentes: [i.agente], partes: i.partes, canal: i.canal, fecha: i.fecha, origenes: [i.id],
    pedido: { origenes: [i.id], clienteId: null, fecha: i.fecha, canal: i.canal, partes: [...i.partes], mes: null },
  }));
  return [...mensajes, ...internos];
}

/** Lo que el servidor confirmó de cada pedido: `ok` si lo procesó. */
export type Resuelto = { origenes: readonly string[]; ok: boolean };
export type EstadoResolucion = { almacen: AlmacenAgentes; guardados: GuardadosPorComercio };
export type ResultadoResolucion = EstadoResolucion & { resueltas: number; fallidas: number };

const PREFIJO_INFORME = 'informe_cliente:';

/**
 * Aplica lo que el servidor confirmó: los pendientes pasan a aprobados o rechazados (en el almacén o en el historial del comercio,
 * según de dónde vienen) y la actividad anota quién lo hizo. Lo que el servidor no pudo enviar sigue pendiente.
 */
export function aplicarResolucion(
  { almacen, guardados }: EstadoResolucion, filas: readonly FilaBandeja[], resueltos: readonly Resuelto[], decision: 'aprobar' | 'rechazar', por: Persona,
): ResultadoResolucion {
  let bandeja = [...almacen.bandeja];
  let actividad = [...almacen.actividad];
  let g = guardados;
  let resueltas = 0;
  let fallidas = 0;

  for (const r of resueltos) {
    const fila = filas.find((f) => f.origenes.length === r.origenes.length && f.origenes.every((o) => r.origenes.includes(o)));
    if (fila === undefined) continue;
    if (!r.ok) {
      fallidas++;
      continue;
    }
    resueltas++;
    for (const origen of fila.origenes) {
      const agente = origen.split(':')[0];
      if (!esAgente(agente)) continue;
      let resumen = fila.titulo;
      let preparadoPor: Persona | null = actividad.find((a) => a.id === `preparado:${origen}`)?.preparadoPor ?? null;
      if (origen.startsWith(PREFIJO_INFORME) && fila.clienteId !== null) {
        const entrada = origen.slice(`${PREFIJO_INFORME}${fila.clienteId}:`.length);
        const actual = g[fila.clienteId];
        preparadoPor = actual?.historial.find((e) => e.id === entrada)?.preparadoPor ?? null; // antes de descartar la entrada
        if (actual !== undefined) g = { ...g, [fila.clienteId]: decision === 'aprobar' ? aprobar(actual, entrada, fila.fecha) : descartarPendiente(actual, entrada) };
        resumen = `${fila.titulo}: informe mensual`;
      } else {
        const item = bandeja.find((i) => i.id === origen);
        bandeja = resolverItem(bandeja, origen, decision === 'aprobar' ? 'aprobado' : 'rechazado');
        if (item !== undefined) resumen = `${item.titulo}: ${item.resumen}`;
      }
      const id = `resuelto:${origen}`;
      if (actividad.some((a) => a.id === id)) continue;
      const registro: RegistroActividad = decision === 'aprobar'
        ? { id, fecha: fila.fecha, agente, accion: 'aprobado_enviado', detalle: resumen, clienteId: fila.clienteId, preparadoPor, aprobadoPor: por }
        : { id, fecha: fila.fecha, agente, accion: 'rechazado', detalle: `${resumen} (rechazado por ${nombreDe(por.usuario)})`, clienteId: fila.clienteId, preparadoPor, aprobadoPor: null };
      actividad = registrar(actividad, registro);
    }
  }
  return { almacen: { ...almacen, bandeja, actividad }, guardados: g, resueltas, fallidas };
}

/** La frase que confirma cuántos mensajes se aprobaron o rechazaron en la bandeja. */
export function avisoDeResolucion(decision: 'aprobar' | 'rechazar', n: number): string {
  if (decision === 'aprobar') return n === 1 ? '1 mensaje aprobado y enviado (simulado).' : `${n} mensajes aprobados y enviados (simulado).`;
  return n === 1 ? '1 mensaje rechazado.' : `${n} mensajes rechazados.`;
}
