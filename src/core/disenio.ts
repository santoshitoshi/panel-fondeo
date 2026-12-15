/**
 * Diseño del detalle del comercio: dónde va cada tarjeta en una grilla de 12 columnas (D59, D60). Puro, sin I/O.
 * El eje vertical está en píxeles (filas de 1 px): la altura de cada tarjeta la mide la interfaz según su contenido,
 * y el usuario solo decide posición y ancho. Cada `h` incluye la separación de abajo.
 */

export const COLUMNAS = 12;
/** Versión del formato guardado. Un guardado de otra versión se descarta. */
export const VERSION_DISENIO = 2;

export type Tarjeta = { id: string; x: number; y: number; w: number; h: number };
export type Disenio = readonly Tarjeta[];

/** Ancho mínimo en columnas para que el contenido siga siendo legible. */
const ANCHOS_MINIMOS: Readonly<Record<string, number>> = {
  kpis: 4, alertas: 3, renovacion: 3, ventas: 4, medios: 3, producto: 3, prestamo: 3, pagos: 3, estimaciones: 3, conciliacion: 3,
};

export const IDS_TARJETAS: readonly string[] = Object.keys(ANCHOS_MINIMOS);

/**
 * El orden de siempre: Ventas diarias a lo ancho; Alertas y Renovación 6 y 6; Medios de pago y Producto 6 y 6;
 * Préstamo, Pagos, Estimaciones y Conciliación a lo ancho. Las alturas son estimadas: hasta medirlas se usan solo
 * para ordenar, la interfaz las reemplaza por las reales.
 */
export const DISENIO_PREDETERMINADO: Disenio = [
  { id: 'kpis', x: 0, y: 0, w: 12, h: 128 },
  { id: 'alertas', x: 0, y: 128, w: 6, h: 236 },
  { id: 'renovacion', x: 6, y: 128, w: 6, h: 236 },
  { id: 'ventas', x: 0, y: 364, w: 12, h: 436 },
  { id: 'medios', x: 0, y: 800, w: 6, h: 316 },
  { id: 'producto', x: 6, y: 800, w: 6, h: 316 },
  { id: 'prestamo', x: 0, y: 1116, w: 12, h: 276 },
  { id: 'pagos', x: 0, y: 1392, w: 12, h: 416 },
  { id: 'estimaciones', x: 0, y: 1808, w: 12, h: 276 },
  { id: 'conciliacion', x: 0, y: 2084, w: 12, h: 356 },
];

export function anchoMinimo(id: string): number {
  return ANCHOS_MINIMOS[id] ?? 1;
}

const entero = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v);

/**
 * Convierte una lista de posiciones en un diseño, o `null` si no es exactamente una posición válida por tarjeta conocida
 * (enteros, dentro de las 12 columnas y sobre el ancho mínimo). Si falta `h` se toma la estimada.
 */
export function disenioDesdeValor(valor: unknown): Disenio | null {
  if (!Array.isArray(valor) || valor.length !== IDS_TARJETAS.length) return null;
  const resultado: Tarjeta[] = [];
  for (const t of valor as unknown[]) {
    if (typeof t !== 'object' || t === null) return null;
    const { id, x, y, w, h } = t as Record<string, unknown>;
    if (typeof id !== 'string' || !IDS_TARJETAS.includes(id)) return null;
    if (!entero(x) || !entero(y) || !entero(w)) return null;
    if (x < 0 || y < 0 || w < anchoMinimo(id) || x + w > COLUMNAS) return null;
    if (h !== undefined && (!entero(h) || h < 1)) return null;
    resultado.push({ id, x, y, w, h: h ?? DISENIO_PREDETERMINADO.find((d) => d.id === id)!.h });
  }
  return new Set(resultado.map((t) => t.id)).size === IDS_TARJETAS.length ? resultado : null;
}

/** Lee un diseño guardado. Cualquier cosa que no sea de la versión actual y válida da el predeterminado. */
export function leerDisenio(texto: string | null): Disenio {
  if (texto === null) return DISENIO_PREDETERMINADO;
  let valor: unknown;
  try {
    valor = JSON.parse(texto);
  } catch {
    return DISENIO_PREDETERMINADO;
  }
  if (typeof valor !== 'object' || valor === null || Array.isArray(valor)) return DISENIO_PREDETERMINADO;
  const { version, tarjetas } = valor as Record<string, unknown>;
  if (version !== VERSION_DISENIO) return DISENIO_PREDETERMINADO;
  return disenioDesdeValor(tarjetas) ?? DISENIO_PREDETERMINADO;
}

/** Se guarda posición y ancho; la altura sale del contenido y no se guarda. */
export function serializarDisenio(disenio: Disenio): string {
  return JSON.stringify({ version: VERSION_DISENIO, tarjetas: disenio.map(({ id, x, y, w }) => ({ id, x, y, w })) });
}

/** Aplica alturas medidas (en píxeles, con la separación incluida) a un diseño. Lo que no se midió conserva su altura. */
export function conAlturas(disenio: Disenio, alturas: Readonly<Record<string, number>>): Disenio {
  return disenio.map((t) => ({ ...t, h: alturas[t.id] ?? t.h }));
}

/** Altura de una tarjeta en filas de la grilla (1 px): el contenido redondeado hacia arriba más la separación de abajo. */
export function filasDeAltura(altoContenido: number, separacion: number): number {
  return Math.max(1, Math.ceil(altoContenido)) + separacion;
}

const acotar = (n: number, min: number, max: number) => Math.min(Math.max(n, min), Math.max(min, max));

const solapa = (a: Tarjeta, b: Tarjeta) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const comparteColumnas = (a: Tarjeta, b: Tarjeta) => a.x < b.x + b.w && b.x < a.x + a.w;

/**
 * Acomoda las tarjetas hacia arriba sin huecos verticales ni solapes. Si dos quieren la misma fila gana `prioritaria`,
 * así la tarjeta que se acaba de mover o agrandar conserva su lugar y las demás se corren.
 */
export function compactar(disenio: Disenio, prioritaria?: string): Disenio {
  const orden = [...disenio].sort((a, b) => a.y - b.y || Number(b.id === prioritaria) - Number(a.id === prioritaria) || a.x - b.x);
  const puestas: Tarjeta[] = [];
  for (const t of orden) {
    let y = 0;
    for (let choque = puestas.find((p) => solapa({ ...t, y }, p)); choque !== undefined; choque = puestas.find((p) => solapa({ ...t, y }, p))) {
      y = choque.y + choque.h;
    }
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

/** Agranda o achica el ancho de una tarjeta `dw` columnas, entre su mínimo y el borde derecho de la grilla. */
export function redimensionarTarjeta(disenio: Disenio, id: string, dw: number): Disenio {
  if (!disenio.some((t) => t.id === id)) return disenio;
  return compactar(disenio.map((t) => (t.id === id ? { ...t, w: acotar(t.w + dw, anchoMinimo(id), COLUMNAS - t.x) } : t)), id);
}
