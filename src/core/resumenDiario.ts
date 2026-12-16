// Correo del agente "Resumen diario del analista" (D87). Solo arma texto: las acciones son las de "Acciones de hoy"
// (`accionesDeHoy`, la misma función que el Resumen de la cartera), recibidas ya calculadas. Más, aparte, los avisos de
// cobranza que pasaron al analista. Es interno: no sale a ningún cliente.

import type { FechaISO } from '../domain/types.ts';
import { textoSinAccionesFechado, tituloAccionesFechado } from './cobranza.ts';
import { textoTareaAnalista, type CasoCobranza } from './cobranzaPreventiva.ts';
import { formatearFechaLarga } from './formato.ts';
import type { AccionHoy } from './resumenCartera.ts';

export type EntradaResumenDiario = {
  acciones: readonly AccionHoy[];
  /** Los casos de cobranza en el escalón "aviso al analista". */
  avisosAlAnalista: readonly CasoCobranza[];
  fecha: FechaISO;
};

export const TITULO_AVISOS_AL_ANALISTA = 'Cobranza: toca contacto directo';

const ETIQUETA_TIPO: Record<AccionHoy['tipo'], string> = { riesgo: 'Riesgo', renovar: 'Renovación' };

export function textoResumenDiario({ acciones, avisosAlAnalista, fecha }: EntradaResumenDiario): { asunto: string; cuerpo: string } {
  const lineas = [
    `${tituloAccionesFechado(fecha)}.`,
    '',
    ...(acciones.length === 0 ? [textoSinAccionesFechado(fecha)] : acciones.map((a) => `- ${a.nombre} (${ETIQUETA_TIPO[a.tipo]}): ${a.texto}`)),
    ...(avisosAlAnalista.length === 0 ? [] : ['', TITULO_AVISOS_AL_ANALISTA, ...avisosAlAnalista.map((c) => `- ${textoTareaAnalista(c)}`)]),
  ];
  return { asunto: tituloAccionesFechado(fecha), cuerpo: lineas.join('\n') };
}
