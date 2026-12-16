'use server';

import { CANALES, type CanalEnvio } from '../../core/envios.ts';
import { decidirEnvio, motivoSinPermiso, puede } from '../../core/permisos.ts';
import { informeParaClienteDe, textoParaCliente } from '../../core/informeParaCliente.ts';
import { claveDeMensaje } from '../../core/textoAprobado.ts';
import type { SolicitudEnvio } from '../../providers/interfaces.ts';
import { congelarTexto } from '../datos/congelarTexto.ts';
import { armarSolicitudesDeEnvio, type PedidoEnvio } from '../../core/centralEnvios.ts';
import { sesionActual } from '../sesion/sesionActual.ts';
import { carteraDeLaPeticion } from '../datos/carteraDeLaPeticion.ts';
import { almacenDeAprobados, destinatarioDe, destinatariosDe, enviarInforme } from '../datos/cargarCartera.ts';

/** Si ese mensaje ya se mostró para aprobar (bandeja), sale ese mismo texto y no uno armado de nuevo (D121). */
async function conTextoGuardado(s: SolicitudEnvio, mes: string): Promise<SolicitudEnvio> {
  const clave = claveDeMensaje({ clienteId: s.clienteId, fecha: s.contenido.informe!.alCorte, canal: s.canal, partes: ['informe_mensual'], mes });
  return { ...s, texto: await congelarTexto(almacenDeAprobados(), clave, s.texto) };
}

/**
 * Aprobar es cosa de Supervisor o Administrador, y quien no puede aprobar nunca envía (D70, D71). Se decide acá, con la sesión de la cookie
 * firmada y sin mirar la opción "requiere aprobación" del navegador: los botones deshabilitados de la interfaz no son la protección.
 */
async function decisionDeEnvio(aprobacion: boolean) {
  return decidirEnvio((await sesionActual())?.rol, aprobacion !== false);
}

/** "Pedir permiso" para desactivar "Requiere aprobación" (D71): el valor vive en el navegador, pero quien decide si se puede cambiar es el servidor. */
export async function cambiarRequiereAprobacion(requiere: boolean): Promise<{ ok: true } | { ok: false; error: string }> {
  if (requiere === true) return { ok: true };
  return puede((await sesionActual())?.rol, 'desactivar_aprobacion') ? { ok: true } : { ok: false, error: motivoSinPermiso('desactivar_aprobacion') };
}

/** `pendiente`: el servidor no lo envió porque el rol no puede enviar sin aprobación; queda "Pendiente de aprobación". */
export type ResultadoEnvioInforme = { ok: true; fecha: string } | { ok: true; pendiente: true } | { ok: false; error: string };

/**
 * "Aprobar y enviar" del panel de envío mensual (D63). Acción de servidor: el canal real (email, WhatsApp) y sus claves
 * nunca corren en el navegador. El informe se arma acá, a partir del comercio y el mes, con la lista blanca del cliente:
 * lo que mande el navegador no puede colar datos. Hoy el envío es simulado. El proxy ya exige sesión.
 */
export async function enviarInformeMensual(clienteId: string, mes: string, canal: string, aprobacion: boolean): Promise<ResultadoEnvioInforme> {
  const decision = await decisionDeEnvio(aprobacion);
  if (decision === 'rechazar') return { ok: false, error: motivoSinPermiso('aprobar_envios') };
  if (typeof clienteId !== 'string' || typeof mes !== 'string' || !CANALES.includes(canal as CanalEnvio)) return { ok: false, error: 'Pedido inválido.' };
  const { clientes } = await carteraDeLaPeticion();
  const c = clientes.find((x) => x.clienteId === clienteId);
  if (!c) return { ok: false, error: 'No encontramos ese comercio.' };
  if (!c.meses.some((m) => m.mes === mes)) return { ok: false, error: 'No hay datos completos de ese mes.' };
  const contacto = await destinatarioDe(clienteId);
  if (!contacto) return { ok: false, error: 'El comercio no tiene un destinatario.' };
  if (decision === 'pendiente') return { ok: true, pendiente: true };
  try {
    const informe = informeParaClienteDe(c, mes);
    const r = await enviarInforme(await conTextoGuardado({
      clienteId, canal: canal as CanalEnvio, contenido: { informe }, texto: textoParaCliente(informe),
      destinatario: canal === 'email' ? contacto.email : contacto.whatsapp,
    }, mes));
    return { ok: true, fecha: r.fecha };
  } catch {
    return { ok: false, error: 'No pudimos enviar el informe. Intenta de nuevo.' };
  }
}

export type ResultadoEnvioMasivo = { ok: true; pendientes: PedidoEnvio[]; enviados: { clienteId: string; mes: string; canal: CanalEnvio; fecha: string }[]; fallidos: { clienteId: string; error: string }[] } | { ok: false; error: string };

const MAX_PEDIDOS = 200;

/**
 * "Aprobar todos" y "Simular envío del mes" de la Central de envíos (D68). Acción de servidor, como la de arriba: cada informe se
 * arma acá, uno por comercio, con la lista blanca del cliente y el contacto de ese mismo comercio (`armarSolicitudesDeEnvio`);
 * del navegador solo llegan comercio, mes y canal. Hoy el envío es simulado. Un fallo en un comercio no frena a los demás.
 */
export async function enviarInformesDelMes(pedidos: PedidoEnvio[], aprobacion: boolean): Promise<ResultadoEnvioMasivo> {
  const decision = await decisionDeEnvio(aprobacion);
  if (decision === 'rechazar') return { ok: false, error: motivoSinPermiso('aprobar_envios') };
  if (!Array.isArray(pedidos) || pedidos.length > MAX_PEDIDOS) return { ok: false, error: 'Pedido inválido.' };
  const { clientes } = await carteraDeLaPeticion();
  const contactos = await destinatariosDe(pedidos.map((p) => (typeof p?.clienteId === 'string' ? p.clienteId : '')));
  const resultado: ResultadoEnvioMasivo = { ok: true, pendientes: [], enviados: [], fallidos: [] };
  for (const armado of armarSolicitudesDeEnvio(clientes, pedidos.map(({ clienteId, mes, canal }) => ({ clienteId, mes, canal })), contactos)) {
    if (!armado.ok) {
      resultado.fallidos.push({ clienteId: String(armado.pedido.clienteId), error: armado.error });
      continue;
    }
    if (decision === 'pendiente') {
      resultado.pendientes.push(armado.pedido);
      continue;
    }
    try {
      const r = await enviarInforme(await conTextoGuardado(armado.solicitud, armado.pedido.mes));
      resultado.enviados.push({ ...armado.pedido, fecha: r.fecha });
    } catch {
      resultado.fallidos.push({ clienteId: armado.pedido.clienteId, error: 'No pudimos enviar el informe.' });
    }
  }
  return resultado;
}
