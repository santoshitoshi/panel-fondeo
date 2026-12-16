// Usuarios de DEMO (D70): archivo de semilla, sin base de datos. Las claves se guardan solo como hash scrypt (`core/claves.ts`).
// La autenticación real (usuarios en una base, proveedor de identidad) es fase 2.
import { verificarClave } from './claves.ts';
import { NOMBRES_DEMO } from './nombresDemo.ts';
import type { Rol } from './permisos.ts';

export interface UsuarioDemo {
  usuario: string;
  /** Nombre inventado, solo para mostrar (D116). */
  nombre: string;
  rol: Rol;
  claveHash: string;
}

export const USUARIOS_DEMO: readonly UsuarioDemo[] = [
  { usuario: 'analista', nombre: NOMBRES_DEMO.analista, rol: 'analista', claveHash: 'scrypt$16384$8$1$b988640a41778eec0ca5eae0e7c44e02$b4ff52b2b6f8c40801ace62e1a9d289a1a9993dd25d932f5df4419d80da3173d' },
  { usuario: 'supervisor', nombre: NOMBRES_DEMO.supervisor, rol: 'supervisor', claveHash: 'scrypt$16384$8$1$85435848393f13d0ae4c898a80d51bb3$ac9071f4e8bb15121232a97bbfb7942801288db7cde2e76d54e6835da0e60b0f' },
  { usuario: 'admin', nombre: NOMBRES_DEMO.admin, rol: 'administrador', claveHash: 'scrypt$16384$8$1$233a725f06c52abf12ab70ae0c36eb09$a2e2b1f3bcd5c978698a8e10247b19d5a5329b25239c3db94766eb2eaac35d42' },
];

/** Solo para la caja "Acceso de demostración" del login. No se usa para validar: eso lo hace el hash (un test comprueba que coinciden). */
export const ACCESOS_DE_DEMO: readonly { usuario: string; clave: string }[] = [
  { usuario: 'analista', clave: 'Analista#Fondeo26' },
  { usuario: 'supervisor', clave: 'Supervisor#Fondeo26' },
  { usuario: 'admin', clave: 'Admin#Fondeo26' },
];

// Hash de una clave que nadie conoce: se verifica igual cuando el usuario no existe, para que tardar lo mismo no delate qué usuarios hay.
const HASH_SENUELO = 'scrypt$16384$8$1$00112233445566778899aabbccddeeff$0000000000000000000000000000000000000000000000000000000000000000';

/** El usuario se busca sin distinguir mayúsculas ni espacios sobrantes. Devuelve null si el usuario o la clave no sirven. */
export function autenticar(usuario: string, clave: string, usuarios: readonly UsuarioDemo[] = USUARIOS_DEMO): UsuarioDemo | null {
  const buscado = usuario.trim().toLowerCase();
  const encontrado = usuarios.find((u) => u.usuario === buscado);
  const ok = verificarClave(clave, encontrado?.claveHash ?? HASH_SENUELO);
  return encontrado !== undefined && ok ? encontrado : null;
}
