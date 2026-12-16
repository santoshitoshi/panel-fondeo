// Los mensajes de los agentes redactados con la API de Claude (D125). Claude recibe solo las líneas variables de la plantilla, que
// sale de la lista blanca del destinatario (`core/redaccionMensajes.ts`); si algo falla o cambia una cifra, sale la plantilla.
// Sin clave no hay IA: sale la plantilla sin mirar lo guardado, así "activa" y el texto nunca se contradicen.

import { motivoDeRechazoDeMensaje } from '../../core/redaccion.ts';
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
      const r = await redactar({
        sobre: `${b.agente}:${destinatario}:${pedido.periodo}`,
        borrador: b.redaccion,
        instrucciones: b.instrucciones,
        rechazo: (nueva) => motivoDeRechazoDeMensaje(b.redaccion, nueva, b.literales),
      });
      return r === null ? b.plantilla : b.armar(r);
    },
  };
}
