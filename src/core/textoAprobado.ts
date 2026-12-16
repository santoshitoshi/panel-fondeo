// El texto de un mensaje que alguien vio y puede aprobar (D121). Lógica pura: la clave con la que se guarda y la lectura de lo guardado.

import type { PedidoMensaje } from './pedidoMensaje.ts';

/** `conIA`: el cuerpo lo redactó un modelo; entonces no sale sin que alguien haya podido verlo y aprobarlo (D126). */
export type TextoMensaje = { asunto: string; cuerpo: string; conIA?: true };

/** El mismo mensaje (comercio, fecha, canal, partes y mes) tiene siempre la misma clave, venga de la bandeja o de la Central. */
export const claveDeMensaje = ({ clienteId, fecha, canal, partes, mes }: Omit<PedidoMensaje, 'origenes'>): string =>
  JSON.stringify([clienteId, fecha, canal, [...partes].sort(), mes]);

export function leerTextoMensaje(crudo: unknown): TextoMensaje | null {
  if (typeof crudo !== 'object' || crudo === null) return null;
  const { asunto, cuerpo, conIA } = crudo as Record<string, unknown>;
  return typeof asunto === 'string' && typeof cuerpo === 'string' ? { asunto, cuerpo, ...(conIA === true ? { conIA } : {}) } : null;
}
