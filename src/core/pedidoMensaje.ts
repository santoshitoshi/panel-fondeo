// Pedido para aprobar o enviar un mensaje de la bandeja (D87). Es lo único que el navegador le manda al servidor: identifica QUÉ
// mensaje, no su contenido. El servidor arma el contenido de nuevo con los datos del comercio (lista blanca), así que nada que
// venga del navegador puede colar datos. Todo se valida acá, en la frontera: un solo pedido inválido rechaza el lote entero.

import type { FechaISO } from '../domain/types.ts';
import type { Mes } from './analisis.ts';
import { PARTES, type ParteMensaje } from './bandeja.ts';
import { CANALES, type CanalEnvio } from './envios.ts';
import { esFechaReal } from './fechaDatos.ts';
import type { MensajeDelDia } from './mensajesDelDia.ts';

export type PedidoMensaje = {
  /** Los ids de la bandeja que este mensaje reúne; aprobarlo los resuelve todos. */
  origenes: string[];
  /** null solo en el informe al prestamista. */
  clienteId: string | null;
  fecha: FechaISO;
  canal: CanalEnvio;
  partes: ParteMensaje[];
  mes: Mes | null;
};

/** Tope por lote: más que los comercios de la cartera, menos que algo que valga la pena abusar. */
export const MAX_PEDIDOS = 200;
const MAX_ORIGENES = 10;
const MAX_TEXTO = 200;
const AVISOS: readonly ParteMensaje[] = ['recordatorio', 'amable', 'firme'];

const esObjeto = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

function leerPedido(x: unknown): PedidoMensaje | null {
  if (!esObjeto(x)) return null;
  const { origenes, clienteId, fecha, canal, partes, mes } = x;
  if (!Array.isArray(origenes) || origenes.length === 0 || origenes.length > MAX_ORIGENES) return null;
  if (!origenes.every((o) => typeof o === 'string' && o.length > 0 && o.length <= MAX_TEXTO)) return null;
  if (typeof fecha !== 'string' || !esFechaReal(fecha) || !CANALES.includes(canal as CanalEnvio)) return null;
  if (!Array.isArray(partes) || partes.length === 0 || !partes.every((p) => (PARTES as readonly unknown[]).includes(p))) return null;
  const lista = partes as ParteMensaje[];
  if (new Set(lista).size !== lista.length || lista.filter((p) => AVISOS.includes(p)).length > 1) return null;
  if (clienteId === null) {
    if (lista.length !== 1 || lista[0] !== 'informe_prestamista' || mes !== null) return null;
  } else {
    if (typeof clienteId !== 'string' || clienteId.length === 0 || clienteId.length > MAX_TEXTO || lista.includes('informe_prestamista')) return null;
    if (lista.includes('informe_mensual') !== (mes !== null) || (mes !== null && (typeof mes !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(mes)))) return null;
  }
  return { origenes: [...(origenes as string[])], clienteId, fecha, canal: canal as CanalEnvio, partes: lista, mes: mes as Mes | null };
}

/** Lee el lote que llegó del navegador. null si no es una lista de 1 a 200 pedidos válidos. */
export function leerPedidos(crudo: unknown): PedidoMensaje[] | null {
  if (!Array.isArray(crudo) || crudo.length === 0 || crudo.length > MAX_PEDIDOS) return null;
  const pedidos = crudo.map(leerPedido);
  return pedidos.every((p): p is PedidoMensaje => p !== null) ? pedidos : null;
}

export const pedidoDeMensaje = (m: MensajeDelDia): PedidoMensaje => ({
  origenes: [...m.origenes], clienteId: m.clienteId, fecha: m.fecha, canal: m.canal, partes: [...m.partes], mes: m.mes,
});

/** El canal elegido por cada comercio, como lo manda el navegador: solo pares válidos y hasta `MAX_PEDIDOS`. */
export function leerCanales(crudo: unknown): Record<string, CanalEnvio> {
  if (!esObjeto(crudo)) return {};
  const canales: Record<string, CanalEnvio> = {};
  for (const [id, canal] of Object.entries(crudo)) {
    if (Object.keys(canales).length >= MAX_PEDIDOS) break;
    if (id.length > 0 && id.length <= MAX_TEXTO && CANALES.includes(canal as CanalEnvio)) canales[id] = canal as CanalEnvio;
  }
  return canales;
}
