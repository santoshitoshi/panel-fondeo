// Límite de intentos de ingreso (D70). EN MEMORIA: cada instancia del servidor tiene su propio conteo y se pierde al reiniciar,
// así que en Vercel (serverless) no es confiable. En producción el conteo va en una base o un servicio (fase 2).

export const MAX_FALLOS = 5;
export const BLOQUEO_MS = 5 * 60 * 1000;

interface Registro { fallos: number; desde: number; bloqueadoHasta: number }

export interface Limitador {
  /** 0 si puede intentar; si no, los ms que faltan para el desbloqueo (el mayor de todas las claves). */
  bloqueoRestanteMs(claves: readonly string[], ahoraMs: number): number;
  registrarFallo(claves: readonly string[], ahoraMs: number): void;
  registrarExito(claves: readonly string[]): void;
}

/** Cada clave (por ejemplo `usuario:ana` o `ip:1.2.3.4`) cuenta por su lado: con 5 fallos seguidos esa clave se bloquea 5 minutos. */
export function crearLimitador(max: number = MAX_FALLOS, bloqueoMs: number = BLOQUEO_MS): Limitador {
  const registros = new Map<string, Registro>();
  return {
    bloqueoRestanteMs(claves, ahoraMs) {
      let restante = 0;
      for (const k of claves) restante = Math.max(restante, (registros.get(k)?.bloqueadoHasta ?? 0) - ahoraMs);
      return Math.max(0, restante);
    },
    registrarFallo(claves, ahoraMs) {
      for (const k of claves) {
        const previo = registros.get(k);
        // Los fallos de hace más que la ventana (o de un bloqueo ya cumplido) se olvidan.
        const vigente = previo !== undefined && ahoraMs - previo.desde < bloqueoMs && previo.bloqueadoHasta <= ahoraMs ? previo : undefined;
        const fallos = (vigente?.fallos ?? 0) + 1;
        registros.set(k, { fallos, desde: vigente?.desde ?? ahoraMs, bloqueadoHasta: fallos >= max ? ahoraMs + bloqueoMs : 0 });
      }
    },
    registrarExito(claves) {
      for (const k of claves) registros.delete(k);
    },
  };
}

export function textoBloqueo(restanteMs: number): string {
  const minutos = Math.max(1, Math.ceil(restanteMs / 60_000));
  return `Demasiados intentos fallidos. Espera ${minutos} ${minutos === 1 ? 'minuto' : 'minutos'} para volver a intentar.`;
}
