// El primer texto que el servidor muestra o prepara para un mensaje queda guardado, y ese es el que se envía (D121): así no sale
// algo distinto de lo que se aprobó, aunque el armado cambie entre una cosa y la otra (un texto redactado por un modelo, por ejemplo).
import { leerTextoMensaje, type TextoMensaje } from '../../core/textoAprobado.ts';
import type { AlmacenTextos } from '../../providers/interfaces.ts';

export async function congelarTexto(almacen: AlmacenTextos, clave: string, nuevo: TextoMensaje): Promise<TextoMensaje> {
  const guardado = leerTextoMensaje(await almacen.leer(clave));
  if (guardado !== null) return guardado;
  await almacen.guardar(clave, nuevo);
  return { asunto: nuevo.asunto, cuerpo: nuevo.cuerpo };
}
