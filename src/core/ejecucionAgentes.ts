// Qué pasa en el almacén de agentes cuando se ejecuta uno ("Simular ahora", D87). Lógica pura: recibe lo que el servidor armó y
// devuelve el almacén nuevo, sin modificar el que recibe. Acá vive la regla de "un mensaje por cliente y día" para lo que se
// agrega a la bandeja, y el registro de actividad de lo que se preparó, pospuso o pasó al analista.

import type { FechaISO } from '../domain/types.ts';
import { registrar, type Persona, type RegistroActividad } from './actividad.ts';
import type { AlmacenAgentes, UltimoResultado } from './almacenAgentes.ts';
import type { AgenteId, Ejecucion } from './agentes.ts';
import { aplicarEjecucion } from './agentesEjecutados.ts';
import type { ItemBandeja } from './bandeja.ts';
import type { GuardadosPorComercio } from './centralEnvios.ts';
import { formatearFechaLarga } from './formato.ts';
import { clientesConEnvioDelDia, planearEnvios } from './mensajesDelDia.ts';

/** Lo que el servidor preparó para un agente que pasa por aprobación: no se envió nada. */
export type Preparado = {
  fecha: FechaISO;
  /** Lo que queda pendiente de aprobación en la bandeja. */
  items: ItemBandeja[];
  /** Los casos que pasaron al analista: tareas internas, no mensajes. */
  avisosAlAnalista: { clienteId: string; nombre: string; texto: string }[];
  vistaPrevia: { asunto: string; cuerpo: string } | null;
};

/** Lo que entregó el servidor del resumen diario (interno: no pasa por aprobación). */
export type Entregado = { fecha: FechaISO; acciones: number; avisosAlAnalista: number; asunto: string; cuerpo: string; destinatario: string };

export type ResumenPreparacion = { nuevos: number; repetidos: number; pospuestos: number; tareas: number };

const yaEsta = (actividad: readonly RegistroActividad[], id: string): boolean => actividad.some((r) => r.id === id);
const plural = (n: number, uno: string, varios: string): string => `${n} ${n === 1 ? uno : varios}`;

function textoResultado(r: ResumenPreparacion): Pick<UltimoResultado, 'texto' | 'tono'> {
  const partes = [
    r.nuevos > 0 ? `${plural(r.nuevos, 'mensaje pendiente', 'mensajes pendientes')} de aprobación` : null,
    r.tareas > 0 ? `${plural(r.tareas, 'aviso', 'avisos')} al analista` : null,
    r.pospuestos > 0 ? `${plural(r.pospuestos, 'pospuesto', 'pospuestos')}` : null,
  ].filter((p): p is string => p !== null);
  if (partes.length === 0) return r.repetidos > 0 ? { texto: 'Sin novedades: ya estaba preparado', tono: 'ok' } : { texto: 'Nada que avisar hoy', tono: 'vacio' };
  return { texto: partes.join(' · '), tono: r.nuevos > 0 ? 'pendiente' : 'ok' };
}

/**
 * Agrega lo preparado a la bandeja respetando "máximo un mensaje por cliente por día": lo ya preparado no se repite, y lo de un cliente
 * que ya recibió un mensaje ese día se pospone. `guardados` es el historial del informe mensual por comercio.
 */
export function aplicarPreparacion(
  almacen: AlmacenAgentes, agente: Extract<AgenteId, 'informe_prestamista' | 'cobranza'>, preparado: Preparado, por: Persona, guardados: GuardadosPorComercio,
): { almacen: AlmacenAgentes; resumen: ResumenPreparacion } {
  const { fecha } = preparado;
  const plan = planearEnvios(preparado.items, almacen.bandeja, clientesConEnvioDelDia(guardados, almacen.bandeja, fecha));
  let actividad = [...almacen.actividad];
  const anotar = (r: Omit<RegistroActividad, 'agente' | 'fecha' | 'preparadoPor' | 'aprobadoPor'>): void => {
    actividad = registrar(actividad, { ...r, agente, fecha, preparadoPor: por, aprobadoPor: null });
  };

  for (const i of plan.agregar) anotar({ id: `preparado:${i.id}`, accion: 'preparado', detalle: i.resumen, clienteId: i.clienteId });
  let pospuestos = 0;
  for (const i of plan.pospuestos) {
    const id = `pospuesto:${i.id}`;
    if (yaEsta(actividad, id)) continue;
    pospuestos++;
    anotar({ id, accion: 'pospuesto', detalle: `${i.resumen}: ese cliente ya recibió un mensaje el ${formatearFechaLarga(fecha)}`, clienteId: i.clienteId });
  }
  let tareas = 0;
  for (const a of preparado.avisosAlAnalista) {
    const id = `tarea:${a.clienteId}:${fecha}`;
    if (yaEsta(actividad, id)) continue;
    tareas++;
    anotar({ id, accion: 'tarea_analista', detalle: a.texto, clienteId: a.clienteId });
  }

  const resumen: ResumenPreparacion = { nuevos: plan.agregar.length, repetidos: plan.repetidos.length, pospuestos, tareas };
  return {
    almacen: aplicarEjecucion({ ...almacen, bandeja: [...plan.agregar, ...almacen.bandeja], actividad }, agente, { fecha, ...textoResultado(resumen) }),
    resumen,
  };
}

/** El resumen diario ya se entregó (simulado): se anota quién lo pidió y a qué correo salió. */
export function aplicarEntrega(almacen: AlmacenAgentes, e: Entregado, por: Persona): AlmacenAgentes {
  const n = almacen.actividad.filter((r) => r.agente === 'resumen_diario' && r.accion === 'entregado' && r.fecha === e.fecha).length;
  const detalle = `${plural(e.acciones, 'acción', 'acciones')} y ${plural(e.avisosAlAnalista, 'aviso', 'avisos')} de cobranza, a ${e.destinatario}`;
  return aplicarEjecucion({
    ...almacen,
    actividad: registrar(almacen.actividad, { id: `entregado:${e.fecha}:${n + 1}`, fecha: e.fecha, agente: 'resumen_diario', accion: 'entregado', detalle, clienteId: null, preparadoPor: por, aprobadoPor: null }),
  }, 'resumen_diario', { fecha: e.fecha, texto: `Entregado a ${e.destinatario}: ${plural(e.acciones, 'acción', 'acciones')}`, tono: 'ok' });
}

/** "Apagado", o la fecha de la próxima ejecución y, si el agente corre a una hora, la hora. */
export function proximaEnTexto(e: Ejecucion | null): string {
  if (e === null) return 'Apagado';
  const fecha = formatearFechaLarga(e.fecha);
  if (e.hora === null) return fecha;
  return `${fecha} · ${e.hora % 12 === 0 ? 12 : e.hora % 12}:00 ${e.hora < 12 ? 'a. m.' : 'p. m.'}`;
}
