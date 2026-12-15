// Sonidos del modo edición (D73): parámetros y reglas puros. El audio en sí (Web Audio) vive en `ui/sonido/pop.ts`.

export type TipoPop = 'subida' | 'corto' | 'bajada';

export interface ParametrosPop {
  /** Frecuencia de la senoidal al empezar y al terminar (Hz): el barrido es lo que hace sonar "burbuja". */
  desdeHz: number;
  hastaHz: number;
  /** Duración total en segundos. */
  duracion: number;
  /** Ganancia máxima (0 a 1): bajita a propósito. */
  volumen: number;
  /** Subida de la envolvente en segundos: sin ataque instantáneo no hay clic. */
  ataque: number;
}

export const PARAMETROS_POP: Readonly<Record<TipoPop, ParametrosPop>> = {
  subida: { desdeHz: 420, hastaHz: 820, duracion: 0.16, volumen: 0.07, ataque: 0.012 },
  corto: { desdeHz: 560, hastaHz: 760, duracion: 0.12, volumen: 0.06, ataque: 0.01 },
  bajada: { desdeHz: 760, hastaHz: 400, duracion: 0.18, volumen: 0.07, ataque: 0.012 },
};

/** Entre un pop y el siguiente tiene que pasar al menos esto: mover con el teclado repetidamente no ametralla. */
export const MIN_ENTRE_POPS_MS = 150;

export function puedeSonar(ultimoMs: number | null, ahoraMs: number, minimoMs: number = MIN_ENTRE_POPS_MS): boolean {
  return ultimoMs === null || ahoraMs - ultimoMs >= minimoMs;
}

export const CLAVE_SONIDO = 'panel-fondeo:sonido-edicion';

/** Activado por defecto: solo un '0' guardado lo silencia. */
export function sonidoActivoDesdeGuardado(valor: string | null): boolean {
  return valor !== '0';
}

export function serializarSonidoActivo(activo: boolean): string {
  return activo ? '1' : '0';
}
