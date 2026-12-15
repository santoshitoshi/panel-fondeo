/** Diseño del detalle del comercio: dónde va cada tarjeta en una grilla de 12 columnas (D59). Puro, sin I/O. */

export const COLUMNAS = 12;

export type Tarjeta = { id: string; x: number; y: number; w: number; h: number };
export type Disenio = readonly Tarjeta[];

/** Tamaño mínimo en celdas (columnas, filas) para que el contenido siga siendo legible. */
const MINIMOS: Readonly<Record<string, { w: number; h: number }>> = {
  kpis: { w: 4, h: 3 },
  alertas: { w: 3, h: 4 },
  renovacion: { w: 3, h: 4 },
  ventas: { w: 4, h: 6 },
  medios: { w: 4, h: 5 },
  prestamo: { w: 3, h: 4 },
  pagos: { w: 3, h: 4 },
  estimaciones: { w: 3, h: 4 },
  conciliacion: { w: 3, h: 4 },
};

export const IDS_TARJETAS: readonly string[] = Object.keys(MINIMOS);

/** El orden y el ancho de siempre, una tarjeta debajo de otra (las alertas y la renovación, lado a lado). */
export const DISENIO_PREDETERMINADO: Disenio = [
  { id: 'kpis', x: 0, y: 0, w: 12, h: 4 },
  { id: 'alertas', x: 0, y: 4, w: 6, h: 7 },
  { id: 'renovacion', x: 6, y: 4, w: 6, h: 7 },
  { id: 'ventas', x: 0, y: 11, w: 12, h: 12 },
  { id: 'medios', x: 0, y: 23, w: 12, h: 10 },
  { id: 'prestamo', x: 0, y: 33, w: 12, h: 9 },
  { id: 'pagos', x: 0, y: 42, w: 12, h: 11 },
  { id: 'estimaciones', x: 0, y: 53, w: 12, h: 8 },
  { id: 'conciliacion', x: 0, y: 61, w: 12, h: 10 },
];

export function minimoDe(id: string): { w: number; h: number } {
  return MINIMOS[id] ?? { w: 1, h: 1 };
}

const entero = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v);

function esTarjetaValida(t: unknown): t is Tarjeta {
  if (typeof t !== 'object' || t === null) return false;
  const { id, x, y, w, h } = t as Record<string, unknown>;
  if (typeof id !== 'string' || !IDS_TARJETAS.includes(id)) return false;
  if (!entero(x) || !entero(y) || !entero(w) || !entero(h)) return false;
  const min = minimoDe(id);
  return x >= 0 && y >= 0 && w >= min.w && h >= min.h && x + w <= COLUMNAS;
}

/** Lee un diseño guardado. Cualquier cosa que no sea exactamente una posición válida por tarjeta conocida da el predeterminado. */
export function leerDisenio(texto: string | null): Disenio {
  if (texto === null) return DISENIO_PREDETERMINADO;
  let valor: unknown;
  try {
    valor = JSON.parse(texto);
  } catch {
    return DISENIO_PREDETERMINADO;
  }
  if (!Array.isArray(valor) || valor.length !== IDS_TARJETAS.length) return DISENIO_PREDETERMINADO;
  if (!valor.every(esTarjetaValida)) return DISENIO_PREDETERMINADO;
  const ids = new Set(valor.map((t) => t.id));
  if (ids.size !== IDS_TARJETAS.length) return DISENIO_PREDETERMINADO;
  return valor.map(({ id, x, y, w, h }) => ({ id, x, y, w, h }));
}

export function serializarDisenio(disenio: Disenio): string {
  return JSON.stringify(disenio.map(({ id, x, y, w, h }) => ({ id, x, y, w, h })));
}

const acotar = (n: number, min: number, max: number) => Math.min(Math.max(n, min), Math.max(min, max));

const solapa = (a: Tarjeta, b: Tarjeta) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const comparteColumnas = (a: Tarjeta, b: Tarjeta) => a.x < b.x + b.w && b.x < a.x + a.w;

/**
 * Acomoda las tarjetas hacia arriba sin que se solapen. Si dos quieren la misma fila gana `prioritaria`,
 * así la tarjeta que se acaba de mover o agrandar conserva su lugar y las demás se corren.
 */
export function compactar(disenio: Disenio, prioritaria?: string): Disenio {
  const orden = [...disenio].sort((a, b) => a.y - b.y || Number(b.id === prioritaria) - Number(a.id === prioritaria) || a.x - b.x);
  const puestas: Tarjeta[] = [];
  for (const t of orden) {
    let y = 0;
    while (puestas.some((p) => solapa({ ...t, y }, p))) y += 1;
    puestas.push({ ...t, y });
  }
  return disenio.map((t) => puestas.find((p) => p.id === t.id)!);
}

/**
 * Mueve una tarjeta `dx` columnas, o la cambia de lugar con la vecina de arriba (`dy` < 0) o de abajo (`dy` > 0).
 * Las demás se acomodan solas; nada se sale de las 12 columnas.
 */
export function moverTarjeta(disenio: Disenio, id: string, dx: number, dy: number): Disenio {
  const t = disenio.find((x) => x.id === id);
  if (t === undefined) return disenio;
  let y = t.y;
  const x = acotar(t.x + dx, 0, COLUMNAS - t.w);
  const vecinas = disenio.filter((o) => o.id !== id && comparteColumnas({ ...t, x }, o));
  if (dy < 0) {
    const arriba = vecinas.filter((o) => o.y < t.y).sort((a, b) => b.y - a.y)[0];
    if (arriba !== undefined) y = arriba.y;
  } else if (dy > 0) {
    const abajo = vecinas.filter((o) => o.y > t.y).sort((a, b) => a.y - b.y)[0];
    if (abajo !== undefined) y = abajo.y + 1;
  }
  return compactar(disenio.map((o) => (o.id === id ? { ...o, x, y } : o)), id);
}

/** Agranda o achica una tarjeta `dw` columnas y `dh` filas, entre su mínimo y el borde derecho de la grilla. */
export function redimensionarTarjeta(disenio: Disenio, id: string, dw: number, dh: number): Disenio {
  if (!disenio.some((t) => t.id === id)) return disenio;
  const min = minimoDe(id);
  return compactar(disenio.map((t) => (t.id === id ? { ...t, w: acotar(t.w + dw, min.w, COLUMNAS - t.x), h: Math.max(min.h, t.h + dh) } : t)), id);
}
