// Datos de "Mi perfil" (D116). Salen solo de la sesión: nadie puede pedir el perfil de otro. Todo es de demostración.
import { sumarDias } from '../domain/fechas.ts';
import { formatearFechaLarga } from './formato.ts';
import { ETIQUETA_ROL, capacidadesDe, type Capacidad, type Rol } from './permisos.ts';
import type { Sesion } from './sesion.ts';
import { USUARIOS_DEMO } from './usuariosSemilla.ts';

export interface Perfil {
  nombre: string;
  iniciales: string;
  usuario: string;
  rol: Rol;
  etiquetaRol: string;
  capacidades: Capacidad[];
  ultimoIngreso: string;
}

/** Simulado: la demo no guarda ingresos. Siempre "ayer", a una hora fija por rol. */
const HORA_DE_INGRESO: Record<Rol, string> = { analista: '8:12 a. m.', supervisor: '9:05 a. m.', administrador: '5:40 p. m.' };

const fechaEnPuertoRico = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Puerto_Rico', year: 'numeric', month: '2-digit', day: '2-digit' });

export function inicialesDe(nombre: string): string {
  const palabras = nombre.trim().split(/\s+/);
  const letras = palabras.length > 1 ? `${palabras[0]![0]}${palabras.at(-1)![0]}` : palabras[0]!.slice(0, 2);
  return letras.toUpperCase();
}

export const nombreDe = (usuario: string): string => USUARIOS_DEMO.find((u) => u.usuario === usuario)?.nombre ?? usuario;

export function perfilDe({ usuario, rol }: Sesion, ahoraMs: number): Perfil {
  const nombre = nombreDe(usuario);
  const ayer = sumarDias(fechaEnPuertoRico.format(ahoraMs), -1);
  return {
    nombre,
    iniciales: inicialesDe(nombre),
    usuario,
    rol,
    etiquetaRol: ETIQUETA_ROL[rol],
    capacidades: capacidadesDe(rol),
    ultimoIngreso: `${formatearFechaLarga(ayer)}, ${HORA_DE_INGRESO[rol]}`,
  };
}
