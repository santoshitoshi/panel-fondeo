// Correo del agente "Resumen diario del analista" (D87). Solo arma texto: las acciones son las de "Acciones de hoy"
// (`accionesDeHoy`, la misma función que el Resumen de la cartera), recibidas ya calculadas. Más, aparte, los avisos de
// cobranza que pasaron al analista. Es interno: no sale a ningún cliente.

import type { FechaISO } from '../domain/types.ts';
import { textoSinAcciones, tituloAcciones } from './cobranza.ts';
import { textoTareaAnalista, type CasoCobranza } from './cobranzaPreventiva.ts';
import { formatearFechaLarga } from './formato.ts';
import type { AccionHoy } from './resumenCartera.ts';

export type EntradaResumenDiario = {
  acciones: readonly AccionHoy[];
  /** Los casos de cobranza en el escalón "aviso al analista". */
  avisosAlAnalista: readonly CasoCobranza[];
  fecha: FechaISO;
  /** "hoy" o "al 5 dic" (`momentoDeFecha`). */
  momento: string;
};

const ETIQUETA_TIPO: Record<AccionHoy['tipo'], string> = { riesgo: 'Riesgo', renovar: 'Renovación' };

export function textoResumenDiario({ acciones, avisosAlAnalista, fecha, momento }: EntradaResumenDiario): { asunto: string; cuerpo: string } {
  const lineas = [
    `${tituloAcciones(momento)}, con datos al ${formatearFechaLarga(fecha)}.`,
    '',
    ...(acciones.length === 0 ? [textoSinAcciones(momento)] : acciones.map((a) => `- ${a.nombre} (${ETIQUETA_TIPO[a.tipo]}): ${a.texto}`)),
    ...(avisosAlAnalista.length === 0 ? [] : ['', 'Cobranza: toca contacto directo', ...avisosAlAnalista.map((c) => `- ${textoTareaAnalista(c)}`)]),
  ];
  return { asunto: `${tituloAcciones(momento)} · ${formatearFechaLarga(fecha)}`, cuerpo: lineas.join('\n') };
}
