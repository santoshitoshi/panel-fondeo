'use server';

import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { DURACION_SESION_MS, NOMBRE_COOKIE, configuracionDeAcceso, crearToken, verificarCredenciales } from '../../core/sesion.ts';

export interface EstadoLogin {
  error: string | null;
}

/** Validación del lado del servidor; la cookie es httpOnly (D52). */
export async function ingresar(_previo: EstadoLogin, datos: FormData): Promise<EstadoLogin> {
  const usuario = String(datos.get('usuario') ?? '');
  const clave = String(datos.get('clave') ?? '');
  const config = configuracionDeAcceso(process.env);
  if (!verificarCredenciales(usuario, clave, config)) {
    return { error: 'Usuario o contraseña incorrectos. Revisá los datos e intentá de nuevo.' };
  }
  const token = await crearToken(config.usuario, config.secreto, Date.now());
  (await cookies()).set(NOMBRE_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: (await headers()).get('x-forwarded-proto') === 'https', // en http plano (demo en red local) un Secure impediría ingresar
    path: '/',
    maxAge: DURACION_SESION_MS / 1000,
  });
  redirect('/');
}

export async function salir(): Promise<void> {
  (await cookies()).delete(NOMBRE_COOKIE);
  redirect('/login');
}
