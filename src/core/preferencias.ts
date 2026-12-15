// Preferencias personales (D78): tamaño de letra, sonidos y volumen. Lógica pura; el guardado en localStorage vive en `ui/preferencias/`.

export type TamanoLetra = 'normal' | 'grande' | 'muy-grande';
export type Volumen = 'bajo' | 'medio' | 'alto';

export interface Preferencias {
  letra: TamanoLetra;
  sonido: boolean;
  volumen: Volumen;
}

/** Tamaño del texto base (1 rem) en Normal. Todo lo demás se mide en rem a partir de esto. */
export const BASE_PX = 15;

export const TAMANOS_LETRA: readonly { id: TamanoLetra; etiqueta: string; px: number }[] = [
  { id: 'normal', etiqueta: 'Normal', px: 15 },
  { id: 'grande', etiqueta: 'Grande', px: 17 },
  { id: 'muy-grande', etiqueta: 'Muy grande', px: 19 },
];

export const VOLUMENES: readonly { id: Volumen; etiqueta: string }[] = [
  { id: 'bajo', etiqueta: 'Bajo' },
  { id: 'medio', etiqueta: 'Medio' },
  { id: 'alto', etiqueta: 'Alto' },
];

export const PREFERENCIAS_INICIALES: Readonly<Preferencias> = { letra: 'normal', sonido: true, volumen: 'medio' };
export const CLAVE_PREFERENCIAS = 'panel-fondeo:preferencias';

export function escalaPx(letra: TamanoLetra): number {
  return TAMANOS_LETRA.find((t) => t.id === letra)?.px ?? BASE_PX;
}

/** Un valor de diseño en px (pensado para Normal) pasado a rem. */
export const pxARem = (px: number): number => px / BASE_PX;
/** Lo que mide en pantalla un valor en rem con cierto tamaño de letra. */
export const remAPx = (rem: number, letra: TamanoLetra): number => rem * escalaPx(letra);

const esLetra = (v: unknown): v is TamanoLetra => TAMANOS_LETRA.some((t) => t.id === v);
const esVolumen = (v: unknown): v is Volumen => VOLUMENES.some((x) => x.id === v);

/** Lee lo guardado. Nunca lanza: cada campo roto o ausente cae a su valor por defecto. */
export function leerPreferencias(valor: string | null): Preferencias {
  let crudo: unknown = null;
  try {
    crudo = valor === null ? null : JSON.parse(valor);
  } catch {
    crudo = null;
  }
  const o = typeof crudo === 'object' && crudo !== null && !Array.isArray(crudo) ? (crudo as Record<string, unknown>) : {};
  return {
    letra: esLetra(o.letra) ? o.letra : PREFERENCIAS_INICIALES.letra,
    sonido: typeof o.sonido === 'boolean' ? o.sonido : PREFERENCIAS_INICIALES.sonido,
    volumen: esVolumen(o.volumen) ? o.volumen : PREFERENCIAS_INICIALES.volumen,
  };
}

export function serializarPreferencias(p: Preferencias): string {
  return JSON.stringify({ letra: p.letra, sonido: p.sonido, volumen: p.volumen });
}
