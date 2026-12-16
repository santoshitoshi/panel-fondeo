'use server';

import { leerConfigs } from '../../core/agentes.ts';
import type { Persona } from '../../core/actividad.ts';
import { leerCanales, leerPedidos } from '../../core/pedidoMensaje.ts';
import type { Entregado, Preparado } from '../../core/ejecucionAgentes.ts';
import { carteraDeLaPeticion } from '../datos/carteraDeLaPeticion.ts';
import { sesionActual } from '../sesion/sesionActual.ts';
import { armarResumenDiario, DEPENDENCIAS_REALES, entregarResumenDiario, prepararAgente, resolverPedidos, textoDelMensaje, vistaPreviaCobranza, type Dependencias, type ResultadoPedido, type TextoDelMensaje, type VistaPreviaDeCobranza } from './ejecutar.ts';

/**
 * Acciones de servidor de la sección "Agentes" (D87). Toda la lógica está en `ejecutar.ts`; acá solo se leen la sesión y lo que llega
 * del navegador (que se valida en la frontera). `por` es quién hizo la acción, según la cookie firmada: el registro de actividad usa
 * ese nombre y no uno que mande el navegador. Todo simulado: no sale nada real.
 */

/** Los datos de la fecha que se está viendo (D83): lo que pide el navegador por `?fecha=`, vía el proxy. */
const dependenciasDeLaPeticion: Dependencias = { ...DEPENDENCIAS_REALES, cartera: () => carteraDeLaPeticion() };

async function quien(): Promise<Persona | null> {
  const s = await sesionActual();
  return s === null ? null : { usuario: s.usuario, rol: s.rol };
}

const SIN_SESION = 'Tu sesión venció. Entra de nuevo.';
const config = (crudo: unknown) => leerConfigs({ cobranza: crudo }).cobranza;

export type RespuestaPreparar = { ok: true; por: Persona; preparado: Preparado } | { ok: false; error: string };

/** "Simular ahora" del informe al prestamista y de la cobranza: deja todo pendiente de aprobación, no envía. Cualquier rol puede preparar. */
export async function prepararAgenteAhora(agente: unknown, configCobranza: unknown, canales: unknown): Promise<RespuestaPreparar> {
  const por = await quien();
  if (por === null) return { ok: false, error: SIN_SESION };
  if (agente !== 'informe_prestamista' && agente !== 'cobranza') return { ok: false, error: 'Pedido inválido.' };
  try {
    return { ok: true, por, preparado: await prepararAgente(agente, dependenciasDeLaPeticion, { config: config(configCobranza), canales: leerCanales(canales) }) };
  } catch {
    return { ok: false, error: 'No pudimos preparar el agente. Intenta de nuevo.' };
  }
}

export type RespuestaEntregar = { ok: true; por: Persona; entregado: Entregado } | { ok: false; error: string };

/** "Simular ahora" del resumen diario: es interno (el correo del analista), así que se entrega sin aprobación. */
export async function entregarResumenAhora(configCobranza: unknown): Promise<RespuestaEntregar> {
  const por = await quien();
  if (por === null) return { ok: false, error: SIN_SESION };
  try {
    return { ok: true, por, entregado: await entregarResumenDiario(dependenciasDeLaPeticion, { config: config(configCobranza) }) };
  } catch {
    return { ok: false, error: 'No pudimos entregar el resumen. Intenta de nuevo.' };
  }
}

export type RespuestaResolver = { ok: true; por: Persona; resultados: ResultadoPedido[] } | { ok: false; error: string };

/** Aprobar o rechazar mensajes de la bandeja. Solo Supervisor y Administrador; el servidor decide por el rol de la cookie (D70, D71). */
export async function resolverMensajes(pedidos: unknown, decision: unknown, configCobranza: unknown): Promise<RespuestaResolver> {
  const por = await quien();
  if (por === null) return { ok: false, error: SIN_SESION };
  const lote = leerPedidos(pedidos);
  if (lote === null || (decision !== 'aprobar' && decision !== 'rechazar')) return { ok: false, error: 'Pedido inválido.' };
  const r = await resolverPedidos(por.rol, decision, lote, { config: config(configCobranza) }, DEPENDENCIAS_REALES);
  return r.ok ? { ok: true, por, resultados: r.resultados } : r;
}

export type RespuestaVistaCobranza = { ok: true; vista: VistaPreviaDeCobranza } | { ok: false; error: string };

/** "Vista previa" de la cobranza: un caso real de cada escalón. No envía ni guarda nada. */
export async function vistaPreviaCobranzaAhora(configCobranza: unknown): Promise<RespuestaVistaCobranza> {
  if ((await quien()) === null) return { ok: false, error: SIN_SESION };
  try {
    return { ok: true, vista: await vistaPreviaCobranza(dependenciasDeLaPeticion, { config: config(configCobranza) }) };
  } catch {
    return { ok: false, error: 'No pudimos armar la vista previa. Intenta de nuevo.' };
  }
}

export type RespuestaVistaResumen = { ok: true; vista: Entregado } | { ok: false; error: string };

/** "Vista previa" del resumen diario: el mismo correo que se entregaría, sin entregarlo. */
export async function vistaPreviaResumenDiarioAhora(configCobranza: unknown): Promise<RespuestaVistaResumen> {
  if ((await quien()) === null) return { ok: false, error: SIN_SESION };
  try {
    return { ok: true, vista: await armarResumenDiario(dependenciasDeLaPeticion, { config: config(configCobranza) }) };
  } catch {
    return { ok: false, error: 'No pudimos armar la vista previa. Intenta de nuevo.' };
  }
}

/** "Ver mensaje" de la bandeja. Cualquier rol con sesión puede leerlo (quien prepara tiene que revisarlo); no envía nada. */
export async function verMensajeAhora(pedido: unknown, configCobranza: unknown): Promise<TextoDelMensaje> {
  if ((await quien()) === null) return { ok: false, error: SIN_SESION };
  const lote = leerPedidos([pedido]);
  if (lote === null) return { ok: false, error: 'Pedido inválido.' };
  try {
    return await textoDelMensaje(DEPENDENCIAS_REALES, lote[0]!, { config: config(configCobranza) });
  } catch {
    return { ok: false, error: 'No pudimos armar el mensaje. Intenta de nuevo.' };
  }
}
