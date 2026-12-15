'use server';

import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { autenticar } from '../../core/usuariosSemilla.ts';
import { estadoConError, type EstadoLogin } from '../../core/login.ts';
import { crearLimitador, textoBloqueo } from '../../core/intentos.ts';
import { DURACION_SESION_MS, NOMBRE_COOKIE, configuracionDeAcceso, crearToken } from '../../core/sesion.ts';

export type { EstadoLogin };

// En memoria (D70): no es confiable en serverless; en producción va en una base o servicio.
const limitador = crearLimitador();

function ipDe(h: Headers): string {
  return h.get('x-forwarded-for')?.split(',')[0]?.trim() || h.get('x-real-ip') || 'desconocida';
}

/** Validación del lado del servidor; la cookie es httpOnly (D52). 5 fallos por usuario o por IP bloquean 5 minutos (D70). */
export async function ingresar(_previo: EstadoLogin, datos: FormData): Promise<EstadoLogin> {
  const usuario = String(datos.get('usuario') ?? '');
  const clave = String(datos.get('clave') ?? '');
  const cabeceras = await headers();
  const claves = [`usuario:${usuario.trim().toLowerCase().slice(0, 64)}`, `ip:${ipDe(cabeceras)}`];
  const bloqueo = limitador.bloqueoRestanteMs(claves, Date.now());
  if (bloqueo > 0) return estadoConError(usuario, textoBloqueo(bloqueo));

  const encontrado = autenticar(usuario, clave);
  if (encontrado === null) {
    limitador.registrarFallo(claves, Date.now());
    const ahora = limitador.bloqueoRestanteMs(claves, Date.now());
    return estadoConError(usuario, ahora > 0 ? textoBloqueo(ahora) : 'Usuario o contraseña incorrectos. Revisa los datos e intenta de nuevo.');
  }
  limitador.registrarExito(claves.slice(0, 1)); // solo el del usuario: entrar bien con una cuenta no borra los fallos de la IP
  const token = await crearToken({ usuario: encontrado.usuario, rol: encontrado.rol }, configuracionDeAcceso(process.env).secreto, Date.now());
  (await cookies()).set(NOMBRE_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: cabeceras.get('x-forwarded-proto') === 'https', // en http plano (demo en red local) un Secure impediría ingresar
    path: '/',
    maxAge: DURACION_SESION_MS / 1000,
  });
  redirect('/');
}

export async function salir(): Promise<void> {
  (await cookies()).delete(NOMBRE_COOKIE);
  redirect('/login');
}
