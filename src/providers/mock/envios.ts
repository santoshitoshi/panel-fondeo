// Envío SIMULADO del informe mensual (D63): no manda nada, no usa la red ni lee claves.
//
// Para conectar email o WhatsApp reales (fase 2): crear providers/<nombre>/ con un `EnviosProvider` que mande por
// SMTP o por la API de WhatsApp Business, SOLO del lado del servidor; las claves van en variables de entorno, nunca en
// el código ni en el navegador. Recibe únicamente un `InformeParaCliente` (lista blanca), así que no hay forma de que
// reciba datos internos. Se elige en providers/index.ts. La interfaz y el panel no cambian.

import type { Destinatario, DestinoInterno, EnviosProvider } from '../interfaces.ts';
import { CLIENTES } from './datos.ts';

/** Contactos ficticios: dominio `.example` y teléfonos 555-01xx, reservados para ficción. Nada llega a una persona real. */
const DESTINATARIOS = new Map<string, Destinatario>(
  CLIENTES.map((c, i) => [c.id, {
    contacto: `Administración de ${c.nombre}`,
    email: `contacto@${c.id.replace(/^c-/, '')}.example`,
    whatsapp: `+1 787-555-01${String(i).padStart(2, '0')}`,
  }]),
);

/** Correos internos ficticios (D87): dominio reservado .example, nunca llegan a una persona real. */
const INTERNOS: Record<DestinoInterno, string> = { prestamista: 'inversor@fondeo.example', analista: 'analista@fondeo.example' };

export const enviosSimulados: EnviosProvider = {
  destinatario: async (clienteId) => DESTINATARIOS.get(clienteId),
  enviar: async ({ contenido }) => ({ estado: 'enviado_simulado', fecha: (contenido.informe ?? contenido.aviso).alCorte }),
  destinatarioInterno: async (destino) => INTERNOS[destino],
  enviarInterno: async ({ fecha }) => ({ estado: 'enviado_simulado', fecha }),
};
