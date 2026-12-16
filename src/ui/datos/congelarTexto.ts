// El primer texto que el servidor muestra o prepara para un mensaje queda guardado, y ese es el que se envía (D121): así no sale
// algo distinto de lo que se aprobó, aunque el armado cambie entre una cosa y la otra (un texto redactado por un modelo, por ejemplo).
import { claveDeMensaje, leerTextoMensaje, type TextoMensaje } from '../../core/textoAprobado.ts';
import type { ParteMensaje } from '../../core/bandeja.ts';
import type { CanalEnvio } from '../../core/envios.ts';
import type { Mes } from '../../core/analisis.ts';
import type { AlmacenTextos, ContenidoParaCliente, RedaccionProvider } from '../../providers/interfaces.ts';

/** `nuevo`: no había nada guardado, así que nadie pudo ver este texto antes de este pedido. */
export type TextoCongelado = { texto: TextoMensaje; nuevo: boolean };

/** `armar` solo se llama si no hay nada guardado. */
export async function congelarTexto(almacen: AlmacenTextos, clave: string, armar: () => Promise<TextoMensaje> | TextoMensaje): Promise<TextoCongelado> {
  const guardado = leerTextoMensaje(await almacen.leer(clave));
  if (guardado !== null) return { texto: guardado, nuevo: false };
  const texto = await armar();
  await almacen.guardar(clave, texto);
  return { texto, nuevo: true };
}

export type MensajeACliente = { clienteId: string; canal: CanalEnvio; partes: ParteMensaje[]; mes: Mes | null; fecha: string; contenido: ContenidoParaCliente };

/** El texto de un mensaje a un comercio: lo guardado o, si no hay, lo que redacte el provider (plantilla o Claude). */
export function textoDeCliente(d: { redaccion: RedaccionProvider; textos: AlmacenTextos }, m: MensajeACliente): Promise<TextoCongelado> {
  return congelarTexto(d.textos, claveDeMensaje(m), () => d.redaccion.redactar({ para: 'cliente', destinatarioId: m.clienteId, periodo: m.mes ?? m.fecha, contenido: m.contenido }));
}

/** Un texto de IA que se acaba de redactar no se envía: primero alguien tiene que poder verlo (D126). */
export const sinRevisar = ({ texto, nuevo }: TextoCongelado): boolean => nuevo && texto.conIA === true;
export const AVISO_SIN_REVISAR = 'El texto lo acaba de redactar la IA y nadie lo ha visto: revísalo en «Ver mensaje» y vuelve a aprobarlo.';
