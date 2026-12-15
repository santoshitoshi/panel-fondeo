// Hash de claves con scrypt (node:crypto, sin dependencias). Solo del lado del servidor: no lo importa el proxy ni el navegador.
// Formato guardado: `scrypt$N$r$p$sal$hash` (sal y hash en hexadecimal). Los parámetros viajan con el hash, así se pueden subir sin romper los viejos.
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

const COSTO = 16384; // N
const BLOQUE = 8; // r
const PARALELISMO = 1; // p
const LARGO = 32;

export function hashearClave(clave: string, sal: Buffer = randomBytes(16)): string {
  const hash = scryptSync(clave, sal, LARGO, { N: COSTO, r: BLOQUE, p: PARALELISMO });
  return ['scrypt', COSTO, BLOQUE, PARALELISMO, sal.toString('hex'), hash.toString('hex')].join('$');
}

export function verificarClave(clave: string, almacenado: string): boolean {
  const partes = almacenado.split('$');
  if (partes.length !== 6 || partes[0] !== 'scrypt') return false;
  const [N, r, p] = [Number(partes[1]), Number(partes[2]), Number(partes[3])];
  const sal = Buffer.from(partes[4] ?? '', 'hex');
  const esperado = Buffer.from(partes[5] ?? '', 'hex');
  if (![N, r, p].every(Number.isInteger) || sal.length === 0 || esperado.length === 0) return false;
  try {
    const hash = scryptSync(clave, sal, esperado.length, { N, r, p });
    return timingSafeEqual(hash, esperado);
  } catch {
    return false; // parámetros que scrypt rechaza
  }
}
