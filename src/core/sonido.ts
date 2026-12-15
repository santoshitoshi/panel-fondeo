// Sonidos de la app (D73, D78): parámetros y reglas puros. El audio en sí (Web Audio) vive en `ui/sonido/pop.ts`.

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

// --- D78: sonidos de eventos, con volumen elegido en Preferencias ---

export type Volumen = 'bajo' | 'medio' | 'alto';
export type SonidoId = TipoPop | 'ingreso' | 'error' | 'exito' | 'tic';

/** Un tono dentro de un sonido: `retraso` en segundos desde el inicio del sonido. */
export interface Tono extends ParametrosPop {
  retraso: number;
}

const unico = (p: ParametrosPop): Tono[] => [{ ...p, retraso: 0 }];

export const SONIDOS: Readonly<Record<SonidoId, readonly Tono[]>> = {
  subida: unico(PARAMETROS_POP.subida),
  corto: unico(PARAMETROS_POP.corto),
  bajada: unico(PARAMETROS_POP.bajada),
  // Ingreso: dos notas suaves que suben.
  ingreso: [
    { desdeHz: 392, hastaHz: 440, duracion: 0.11, volumen: 0.055, ataque: 0.012, retraso: 0 },
    { desdeHz: 523, hastaHz: 587, duracion: 0.15, volumen: 0.06, ataque: 0.012, retraso: 0.09 },
  ],
  // Error: un tono grave y corto, sin armónicos ni subida: nunca estridente.
  error: [{ desdeHz: 220, hastaHz: 165, duracion: 0.18, volumen: 0.07, ataque: 0.015, retraso: 0 }],
  // Éxito: dos notas que suben, un poco más brillantes que el ingreso.
  exito: [
    { desdeHz: 523, hastaHz: 587, duracion: 0.1, volumen: 0.055, ataque: 0.01, retraso: 0 },
    { desdeHz: 784, hastaHz: 880, duracion: 0.14, volumen: 0.06, ataque: 0.01, retraso: 0.08 },
  ],
  // Tic de los switches: apenas un toque.
  tic: [{ desdeHz: 900, hastaHz: 780, duracion: 0.045, volumen: 0.03, ataque: 0.004, retraso: 0 }],
};

/** Qué sonido corresponde a cada evento. Lo que no está acá (hover, navegación, filtros, orden, período, abrir/cerrar paneles) no suena. */
const SONIDO_DE_EVENTO: Readonly<Record<string, SonidoId>> = {
  ingreso: 'ingreso',
  error: 'error',
  'envio-aprobado': 'exito',
  'aprobar-todos': 'exito',
  'pdf-descargado': 'bajada',
  'informe-listo': 'bajada',
  switch: 'tic',
  'tic-navegacion': 'tic',
  'fecha-elegida': 'tic',
  'cerrar-sesion': 'bajada',
  'edicion-entrar': 'subida',
  'edicion-soltar': 'corto',
  'edicion-salir': 'bajada',
};

export type EventoSonido = 'ingreso' | 'error' | 'envio-aprobado' | 'aprobar-todos' | 'pdf-descargado' | 'informe-listo' | 'switch' | 'tic-navegacion' | 'fecha-elegida' | 'cerrar-sesion' | 'edicion-entrar' | 'edicion-soltar' | 'edicion-salir';

export function sonidoDeEvento(evento: string): SonidoId | null {
  return Object.hasOwn(SONIDO_DE_EVENTO, evento) ? SONIDO_DE_EVENTO[evento]! : null;
}

export const FACTOR_VOLUMEN: Readonly<Record<Volumen, number>> = { bajo: 0.5, medio: 1, alto: 1.8 };
/** Ganancia máxima absoluta, sea cual sea el volumen elegido. */
export const GANANCIA_MAXIMA = 0.15;

/** Los tonos de un sonido con el volumen elegido aplicado. */
export function tonosDeSonido(id: SonidoId, volumen: Volumen = 'medio'): Tono[] {
  const f = FACTOR_VOLUMEN[volumen];
  return SONIDOS[id].map((t) => ({ ...t, volumen: Math.min(GANANCIA_MAXIMA, t.volumen * f) }));
}

/** El login marca esto en sessionStorage al enviar; el panel lo lee al cargar, suena el ingreso y lo borra. */
export const CLAVE_INGRESO_PENDIENTE = 'panel-fondeo:ingreso-pendiente';

/**
 * Elementos de navegación que hacen "tic" al tocarlos (D80): tarjetas de sector de Inicio, ítems de la barra lateral, tarjetas de comercio
 * de la pantalla de Sector y filas de las listas de Inicio que llevan a un comercio. Se marcan con `data-tic="<valor>"`; lo que no esté acá no suena.
 */
export const ELEMENTOS_CON_TIC = ['tarjeta-sector', 'item-barra', 'tarjeta-comercio', 'fila-comercio', 'perfil-usuario', 'perfil-preferencias', 'tarjeta-agente'] as const;

/** "Cerrar sesión" del menú de perfil (D82): el pop descendente de "Listo" del modo edición, antes de salir. "Mi perfil" (deshabilitado) no lleva marca. */
export const ELEMENTO_DE_SALIDA = 'perfil-salir';

export function eventoDeToque(valorDataTic: string | null | undefined): EventoSonido | null {
  if (valorDataTic === ELEMENTO_DE_SALIDA) return 'cerrar-sesion';
  return (ELEMENTOS_CON_TIC as readonly (string | null | undefined)[]).includes(valorDataTic) ? 'tic-navegacion' : null;
}
