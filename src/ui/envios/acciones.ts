'use server';

import { CANALES, type CanalEnvio } from '../../core/envios.ts';
import { informeParaClienteDe } from '../../core/informeParaCliente.ts';
import { cargarCartera, destinatarioDe, enviarInforme } from '../datos/cargarCartera.ts';

export type ResultadoEnvioInforme = { ok: true; fecha: string } | { ok: false; error: string };

/**
 * "Aprobar y enviar" del panel de envío mensual (D63). Acción de servidor: el canal real (email, WhatsApp) y sus claves
 * nunca corren en el navegador. El informe se arma acá, a partir del comercio y el mes, con la lista blanca del cliente:
 * lo que mande el navegador no puede colar datos. Hoy el envío es simulado. El proxy ya exige sesión.
 */
export async function enviarInformeMensual(clienteId: string, mes: string, canal: string): Promise<ResultadoEnvioInforme> {
  if (typeof clienteId !== 'string' || typeof mes !== 'string' || !CANALES.includes(canal as CanalEnvio)) return { ok: false, error: 'Pedido inválido.' };
  const { clientes } = await cargarCartera();
  const c = clientes.find((x) => x.clienteId === clienteId);
  if (!c) return { ok: false, error: 'No encontramos ese comercio.' };
  if (!c.meses.some((m) => m.mes === mes)) return { ok: false, error: 'No hay datos completos de ese mes.' };
  const contacto = await destinatarioDe(clienteId);
  if (!contacto) return { ok: false, error: 'El comercio no tiene un destinatario.' };
  try {
    const r = await enviarInforme({
      clienteId, canal: canal as CanalEnvio, informe: informeParaClienteDe(c, mes),
      destinatario: canal === 'email' ? contacto.email : contacto.whatsapp,
    });
    return { ok: true, fecha: r.fecha };
  } catch {
    return { ok: false, error: 'No pudimos enviar el informe. Intenta de nuevo.' };
  }
}
