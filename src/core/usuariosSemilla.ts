// Usuarios de DEMO (D70): archivo de semilla, sin base de datos. Las claves se guardan solo como hash scrypt (`core/claves.ts`).
// La autenticación real (usuarios en una base, proveedor de identidad) es fase 2.
import { verificarClave } from './claves.ts';
import type { Rol } from './permisos.ts';

export interface UsuarioDemo {
  usuario: string;
  rol: Rol;
  claveHash: string;
}

export const USUARIOS_DEMO: readonly UsuarioDemo[] = [
  { usuario: 'analista', rol: 'analista', claveHash: 'scrypt$16384$8$1$d12c4a915b308103b351ec95df6ba116$ea5be3458cd41d8214d83d9de5192361d41ca8e9b464cc6c7b6ea58323b552cb' },
  { usuario: 'supervisor', rol: 'supervisor', claveHash: 'scrypt$16384$8$1$e4de3863eafb1627641c1d342705ecb8$30a57522c46f3e8d589251955d5fc40aa068340c145956a49979856536564351' },
  { usuario: 'admin', rol: 'administrador', claveHash: 'scrypt$16384$8$1$a5f7db588edb426b5ce8782f289c504a$0a57feacfce725099a749763edd2962ea069d6896347a275a7400c5d365e204b' },
];

/** Solo para la caja "Acceso de demostración" del login. No se usa para validar: eso lo hace el hash (un test comprueba que coinciden). */
export const ACCESOS_DE_DEMO: readonly { usuario: string; clave: string }[] = [
  { usuario: 'analista', clave: 'demo123' },
  { usuario: 'supervisor', clave: 'super123' },
  { usuario: 'admin', clave: 'admin123' },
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
