import { cookies } from 'next/headers';
import { NOMBRE_COOKIE, configuracionDeAcceso, leerSesion, type Sesion } from '../../core/sesion.ts';

/** La sesión de la petición, leída de la cookie firmada. Solo del lado del servidor: es lo que respalda los permisos (D70). */
export async function sesionActual(): Promise<Sesion | null> {
  const { secreto } = configuracionDeAcceso(process.env);
  return leerSesion((await cookies()).get(NOMBRE_COOKIE)?.value, secreto, Date.now());
}
