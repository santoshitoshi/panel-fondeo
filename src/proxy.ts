import { NextResponse } from 'next/server.js';
import type { NextRequest } from 'next/server.js';
import { NOMBRE_COOKIE, configuracionDeAcceso, esRutaPublica, leerSesion } from './core/sesion.ts';

// Sin sesión válida, todo redirige a /login (D52). Con sesión, /login lleva a Inicio.
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const { secreto } = configuracionDeAcceso(process.env);
  const conSesion = (await leerSesion(request.cookies.get(NOMBRE_COOKIE)?.value, secreto, Date.now())) !== null;
  if (esRutaPublica(pathname)) {
    return conSesion ? NextResponse.redirect(new URL('/', request.url)) : NextResponse.next();
  }
  return conSesion ? NextResponse.next() : NextResponse.redirect(new URL('/login', request.url));
}

export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'] };
