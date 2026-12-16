import { NextResponse } from 'next/server.js';
import type { NextRequest } from 'next/server.js';
import { ENCABEZADO_FECHA } from './core/fechaDatos.ts';
import { ErrorDeConfiguracion, NOMBRE_COOKIE, configuracionDeAcceso, esRutaPublica, leerSesion } from './core/sesion.ts';

// Sin sesión válida, todo redirige a /login (D52). Con sesión, /login lleva a Inicio.
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  let secreto: string;
  try {
    ({ secreto } = configuracionDeAcceso(process.env));
  } catch (error) {
    if (!(error instanceof ErrorDeConfiguracion)) throw error;
    // Sin secreto no se sirve nada (D129): se dice el motivo en pantalla y en el registro del servidor.
    console.error(error.message);
    return new NextResponse(error.message, { status: 503, headers: { 'content-type': 'text/plain; charset=utf-8' } });
  }
  const conSesion = (await leerSesion(request.cookies.get(NOMBRE_COOKIE)?.value, secreto, Date.now())) !== null;
  if (esRutaPublica(pathname)) {
    return conSesion ? NextResponse.redirect(new URL('/', request.url)) : NextResponse.next();
  }
  if (!conSesion) return NextResponse.redirect(new URL('/login', request.url));
  // La fecha de los datos (?fecha=, D83) viaja a las páginas, los PDF y las acciones por este encabezado: el layout no recibe searchParams.
  const encabezados = new Headers(request.headers);
  encabezados.delete(ENCABEZADO_FECHA);
  const fecha = request.nextUrl.searchParams.get('fecha');
  if (fecha !== null) encabezados.set(ENCABEZADO_FECHA, fecha);
  return NextResponse.next({ request: { headers: encabezados } });
}

export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico|icon.png|apple-icon.png).*)'] };
