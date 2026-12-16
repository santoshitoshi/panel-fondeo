// Cuándo un toque sobre algo con `data-tic` hace sonar el "tic" (D136). Lógica pura; los eventos del navegador los adapta `SonidoDeNavegacion`.
// Mouse: al presionar. Dedo o lápiz: recién en el clic, y solo si el toque no se movió ni scrolleó.

/** Cuánto se puede mover el dedo (en píxeles CSS) sin que deje de ser un tap. */
export const UMBRAL_TAP_PX = 10;

/** Un toque táctil que todavía puede terminar en tap. */
export interface ToquePendiente {
  x: number;
  y: number;
  marca: string | undefined;
}

export type GestoDeToque =
  /** `puntero` es `PointerEvent.pointerType`; `marca`, el `data-tic` de lo tocado. */
  | { tipo: 'presionar'; puntero: string; x: number; y: number; marca: string | undefined }
  | { tipo: 'mover' | 'soltar'; x: number; y: number }
  /** `cancelar`: el navegador se quedó con el gesto, hubo una tecla o cambió la vista. */
  | { tipo: 'scroll' | 'cancelar' | 'clic' };

export interface Paso {
  pendiente: ToquePendiente | null;
  /** La marca que suena en este paso, si alguna. */
  marca?: string | undefined;
}

export function pasoDeToque(pendiente: ToquePendiente | null, gesto: GestoDeToque): Paso {
  switch (gesto.tipo) {
    case 'presionar':
      if (gesto.puntero === 'mouse') return { pendiente: null, marca: gesto.marca };
      return { pendiente: { x: gesto.x, y: gesto.y, marca: gesto.marca } };
    case 'mover':
    case 'soltar':
      if (pendiente === null || Math.hypot(gesto.x - pendiente.x, gesto.y - pendiente.y) > UMBRAL_TAP_PX) return { pendiente: null };
      return { pendiente };
    case 'scroll':
    case 'cancelar':
      return { pendiente: null };
    case 'clic':
      return { pendiente: null, marca: pendiente?.marca };
  }
}
