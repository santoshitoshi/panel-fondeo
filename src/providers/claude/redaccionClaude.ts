// Los mensajes de los agentes redactados con la API de Claude (D125, D128). Claude no recibe ningún dato: solo llena el saludo, la
// transición y la despedida que van entre los hechos de la plantilla (`core/redaccionMensajes.ts`). Si algo falla o su texto trae una
// cifra, una fecha o un hecho, sale la plantilla.
// Sin clave no hay IA: sale la plantilla sin mirar lo guardado, así "activa" y el texto nunca se contradicen.

import { CAMPOS_DE_MENSAJE } from '../../core/redaccion.ts';
import { borradorDe } from '../../core/redaccionMensajes.ts';
import type { RedaccionProvider } from '../interfaces.ts';
import { claveDeApi, redactorClaude, type OpcionesClaude } from './pedirRedaccion.ts';

export type OpcionesRedaccionClaude = OpcionesClaude;

export function redaccionClaude(opciones: OpcionesRedaccionClaude): RedaccionProvider {
  const apiKey = opciones.apiKey ?? claveDeApi;
  const redactar = redactorClaude({ ...opciones, apiKey }, 'mensaje');
  const activa = (): boolean => Boolean(apiKey()?.trim());
  return {
    activa,
    redactar: async (pedido) => {
      const b = borradorDe(pedido);
      if (!activa()) return b.plantilla;
      const destinatario = pedido.para === 'analista' ? 'analista' : pedido.destinatarioId;
      const huecos = await redactar({ sobre: `${b.agente}:${destinatario}:${pedido.periodo}`, campos: CAMPOS_DE_MENSAJE, instrucciones: b.instrucciones });
      return huecos === null ? b.plantilla : b.armar(huecos);
    },
  };
}
