// El envío del informe mensual a un comercio, del lado del servidor, con las dependencias inyectadas para probarlo sin Next.
import { CANALES, type CanalEnvio } from '../../core/envios.ts';
import type { Mes } from '../../core/analisis.ts';
import type { InformeParaCliente } from '../../core/informeParaCliente.ts';
import type { TextoMensaje } from '../../core/textoAprobado.ts';
import type { AlmacenTextos, RedaccionProvider, ResultadoEnvio, SolicitudEnvio } from '../../providers/interfaces.ts';
import { AVISO_SIN_REVISAR, sinRevisar, textoDeCliente, type MensajeACliente } from '../datos/congelarTexto.ts';

export type DepsEnvio = { redaccion: RedaccionProvider; textos: AlmacenTextos; enviar: (s: SolicitudEnvio) => Promise<ResultadoEnvio> };
export type PedidoInforme = { clienteId: string; mes: Mes; canal: CanalEnvio; destinatario: string; informe: InformeParaCliente };
export type ResultadoEnvioInforme = { ok: true; fecha: string } | { ok: true; pendiente: true } | { ok: false; error: string };

const mensajeDe = (p: PedidoInforme, canal: CanalEnvio): MensajeACliente =>
  ({ clienteId: p.clienteId, canal, partes: ['informe_mensual'], mes: p.mes, fecha: p.informe.alCorte, contenido: { informe: p.informe } });

/** `esAprobacion`: alguien con permiso lo aprobó. Sin eso, un texto de IA queda pendiente (D126). */
export async function enviarInformeAlCliente(d: DepsEnvio, p: PedidoInforme, esAprobacion: boolean): Promise<ResultadoEnvioInforme> {
  if (!esAprobacion && d.redaccion.activa()) return { ok: true, pendiente: true };
  const congelado = await textoDeCliente(d, mensajeDe(p, p.canal));
  if (!esAprobacion && congelado.texto.conIA) return { ok: true, pendiente: true };
  if (sinRevisar(congelado)) return { ok: false, error: AVISO_SIN_REVISAR };
  const r = await d.enviar({ clienteId: p.clienteId, canal: p.canal, destinatario: p.destinatario, contenido: { informe: p.informe }, texto: congelado.texto });
  return { ok: true, fecha: r.fecha };
}

/**
 * El texto de IA que se va a aprobar desde el historial de un comercio, fijado para los dos canales (es el mismo). Con plantillas
 * devuelve null: la pantalla arma la vista previa sola y no hace falta fijar nada.
 */
export async function textoParaRevisar(d: DepsEnvio, p: PedidoInforme): Promise<TextoMensaje | null> {
  if (!d.redaccion.activa()) return null;
  const { texto } = await textoDeCliente(d, mensajeDe(p, p.canal));
  for (const canal of CANALES) if (canal !== p.canal) await textoDeCliente({ ...d, redaccion: { ...d.redaccion, redactar: async () => texto } }, mensajeDe(p, canal));
  return texto;
}
