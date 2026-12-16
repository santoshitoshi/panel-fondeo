// Sesión de DEMO (D52, D70): cookie firmada con el usuario y su rol. La autenticación real es fase 2.
// Módulo puro: sin I/O, solo Web Crypto (funciona en el proxy y en Node).
import { esRol, type Rol } from './permisos.ts';

export const NOMBRE_COOKIE = 'sesion_panel';
export const DURACION_SESION_MS = 8 * 60 * 60 * 1000;

export interface ConfiguracionAcceso {
  secreto: string;
}

const SECRETO_POR_DEFECTO = 'secreto-de-demo-cambiar-en-env';

export const MENSAJE_SIN_SECRETO =
  'Error de configuración: falta la variable de entorno AUTH_SECRETO, o tiene el valor de demo que está en el código. ' +
  'Cárgala en el servidor con una cadena larga al azar y vuelve a publicar la app (ver "Publicar en Vercel" en el README).';

export class ErrorDeConfiguracion extends Error {}

/** En producción no hay valor por defecto (D129): con el secreto que está en el código cualquiera fabrica una sesión. */
export function configuracionDeAcceso(env: Record<string, string | undefined>): ConfiguracionAcceso {
  const v = env.AUTH_SECRETO?.trim();
  if (v !== undefined && v !== '' && v !== SECRETO_POR_DEFECTO) return { secreto: v };
  if (env.NODE_ENV === 'production') throw new ErrorDeConfiguracion(MENSAJE_SIN_SECRETO);
  return { secreto: SECRETO_POR_DEFECTO };
}

/** Comparación en tiempo constante (no corta en la primera diferencia). */
function iguales(a: string, b: string): boolean {
  let diff = a.length ^ b.length;
  const n = Math.max(a.length, b.length);
  for (let i = 0; i < n; i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

async function firmar(mensaje: string, secreto: string): Promise<string> {
  const enc = new TextEncoder();
  const llave = await crypto.subtle.importKey('raw', enc.encode(secreto), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const firma = new Uint8Array(await crypto.subtle.sign('HMAC', llave, enc.encode(mensaje)));
  return Array.from(firma, (b) => b.toString(16).padStart(2, '0')).join('');
}

export interface Sesion {
  usuario: string;
  rol: Rol;
}

/** Token `usuario.rol.vence.firma`: el rol viaja firmado, así que el navegador no puede cambiarlo. `ahoraMs` se pasa por parámetro para poder probarlo. */
export async function crearToken(sesion: Sesion, secreto: string, ahoraMs: number): Promise<string> {
  const cuerpo = `${encodeURIComponent(sesion.usuario)}.${sesion.rol}.${ahoraMs + DURACION_SESION_MS}`;
  return `${cuerpo}.${await firmar(cuerpo, secreto)}`;
}

/** La sesión del token, o null si falta, está alterada, vencida, es de otro secreto o trae un rol desconocido. */
export async function leerSesion(token: string | undefined, secreto: string, ahoraMs: number): Promise<Sesion | null> {
  if (!token) return null;
  const partes = token.split('.');
  if (partes.length !== 4) return null;
  const [usuario, rol, vence, firma] = partes as [string, string, string, string];
  const caducidad = Number(vence);
  if (!esRol(rol) || !Number.isFinite(caducidad) || caducidad < ahoraMs) return null;
  if (!iguales(firma, await firmar(`${usuario}.${rol}.${vence}`, secreto))) return null;
  try {
    return { usuario: decodeURIComponent(usuario), rol };
  } catch {
    return null;
  }
}

export function esRutaPublica(ruta: string): boolean {
  return ruta === '/login';
}
