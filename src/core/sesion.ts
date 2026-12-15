// Sesión de DEMO (D52): credenciales de prueba y cookie firmada. La autenticación real es fase 2.
// Módulo puro: sin I/O, solo Web Crypto (funciona en el proxy y en Node).

export const NOMBRE_COOKIE = 'sesion_panel';
export const DURACION_SESION_MS = 8 * 60 * 60 * 1000;

export interface ConfiguracionAcceso {
  usuario: string;
  clave: string;
  secreto: string;
}

const POR_DEFECTO: ConfiguracionAcceso = {
  usuario: 'analista',
  clave: 'demo123',
  secreto: 'secreto-de-demo-cambiar-en-env',
};

function valor(v: string | undefined, porDefecto: string): string {
  return v !== undefined && v.trim() !== '' ? v.trim() : porDefecto;
}

export function configuracionDeAcceso(env: Record<string, string | undefined>): ConfiguracionAcceso {
  return {
    usuario: valor(env.AUTH_USUARIO, POR_DEFECTO.usuario),
    clave: valor(env.AUTH_CLAVE, POR_DEFECTO.clave),
    secreto: valor(env.AUTH_SECRETO, POR_DEFECTO.secreto),
  };
}

/** Comparación en tiempo constante (no corta en la primera diferencia). */
function iguales(a: string, b: string): boolean {
  let diff = a.length ^ b.length;
  const n = Math.max(a.length, b.length);
  for (let i = 0; i < n; i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

export function verificarCredenciales(usuario: string, clave: string, config: ConfiguracionAcceso): boolean {
  const okUsuario = iguales(usuario.trim(), config.usuario);
  const okClave = iguales(clave, config.clave);
  return okUsuario && okClave;
}

async function firmar(mensaje: string, secreto: string): Promise<string> {
  const enc = new TextEncoder();
  const llave = await crypto.subtle.importKey('raw', enc.encode(secreto), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const firma = new Uint8Array(await crypto.subtle.sign('HMAC', llave, enc.encode(mensaje)));
  return Array.from(firma, (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Token `usuario.vence.firma`; `ahoraMs` se pasa por parámetro para poder probarlo. */
export async function crearToken(usuario: string, secreto: string, ahoraMs: number): Promise<string> {
  const cuerpo = `${encodeURIComponent(usuario)}.${ahoraMs + DURACION_SESION_MS}`;
  return `${cuerpo}.${await firmar(cuerpo, secreto)}`;
}

export async function verificarToken(token: string | undefined, secreto: string, ahoraMs: number): Promise<boolean> {
  if (!token) return false;
  const partes = token.split('.');
  if (partes.length !== 3) return false;
  const [usuario, vence, firma] = partes as [string, string, string];
  const caducidad = Number(vence);
  if (!Number.isFinite(caducidad) || caducidad < ahoraMs) return false;
  return iguales(firma, await firmar(`${usuario}.${vence}`, secreto));
}

export function esRutaPublica(ruta: string): boolean {
  return ruta === '/login';
}
