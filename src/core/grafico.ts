// Escala del eje Y del gráfico de ventas. Función pura, en centavos.

const PASOS = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];

/** El menor "valor lindo" (1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8 por una potencia de 10) que no queda bajo el máximo. Sin ventas: 100. */
export function maximoDelEje(maximo: number): number {
  if (maximo <= 0) return 100;
  const potencia = 10 ** Math.floor(Math.log10(maximo));
  const paso = PASOS.find((m) => Math.round(m * potencia) >= maximo)!;
  return Math.round(paso * potencia);
}

type Dia = { caja: number; web: number };

/** Total de cada canal en la serie, para la leyenda del gráfico. */
export function totalesPorCanal(serie: readonly Dia[]): { caja: number; web: number } {
  return serie.reduce((t, p) => ({ caja: t.caja + p.caja, web: t.web + p.web }), { caja: 0, web: 0 });
}

/** Promedio de caja + web de los `ventana` días que terminan en cada día, al centavo. null hasta tener la ventana completa. */
export function promedioMovil(serie: readonly Dia[], ventana: number): (number | null)[] {
  if (!Number.isInteger(ventana) || ventana < 1) throw new RangeError(`la ventana debe ser un entero positivo: ${ventana}`);
  let suma = 0;
  return serie.map((p, i) => {
    suma += p.caja + p.web;
    if (i >= ventana) suma -= serie[i - ventana]!.caja + serie[i - ventana]!.web;
    return i + 1 < ventana ? null : Math.round(suma / ventana);
  });
}

/** El valor más alto que dibuja el gráfico: la suma de caja y web si se apilan, o el mayor de caja, web o promedio si van en líneas. */
export function picoDeVentas(serie: readonly Dia[], promedio: readonly (number | null)[], apilado: boolean): number {
  const dia = apilado ? serie.map((p) => p.caja + p.web) : serie.flatMap((p) => [p.caja, p.web]);
  return Math.max(0, ...dia, ...promedio.filter((m): m is number => m !== null));
}

export type Punto = { x: number; y: number };

const n = (valor: number): string => String(Math.round(valor * 100) / 100);
const par = (p: Punto): string => `${n(p.x)},${n(p.y)}`;

/** Trazo de una línea que pasa por los puntos. Sin puntos, vacío. */
export function rutaLinea(puntos: readonly Punto[]): string {
  return puntos.length === 0 ? '' : `M${puntos.map(par).join('L')}`;
}

/** Trazo cerrado de un área: sigue el borde de arriba de izquierda a derecha y vuelve por el de abajo. */
export function rutaArea(superior: readonly Punto[], inferior: readonly Punto[]): string {
  return superior.length === 0 ? '' : `M${[...superior, ...[...inferior].reverse()].map(par).join('L')}Z`;
}

export type SegmentoDona = {
  /** Posición del valor en la lista original: los valores en cero no tienen segmento. */
  indice: number;
  fraccion: number;
  d: string;
  /** Punto en medio del anillo, para anclar la tarjeta del puntero. */
  medio: Punto;
};

/** Segmentos de una dona (anillo entre `radioInt` y `radioExt`). Empiezan arriba y giran a la derecha. */
export function segmentosDona(valores: readonly number[], cx: number, cy: number, radioExt: number, radioInt: number): SegmentoDona[] {
  const total = valores.reduce((suma, v) => suma + Math.max(0, v), 0);
  if (total <= 0) return [];
  const en = (radio: number, vuelta: number): Punto => ({ x: cx + radio * Math.sin(vuelta * 2 * Math.PI), y: cy - radio * Math.cos(vuelta * 2 * Math.PI) });
  const medioRadio = (radioExt + radioInt) / 2;
  let desde = 0;
  const segmentos: SegmentoDona[] = [];
  valores.forEach((valor, indice) => {
    if (valor <= 0) return;
    const fraccion = valor / total;
    const hasta = desde + fraccion;
    const grande = fraccion > 0.5 ? 1 : 0;
    const medio = en(medioRadio, (desde + hasta) / 2);
    let d: string;
    if (fraccion === 1) {
      // Un arco de 360° no se puede dibujar: dos medias vueltas por borde, y el hueco por regla par-impar.
      d = `M${par(en(radioExt, 0))}A${n(radioExt)},${n(radioExt)} 0 1 1 ${par(en(radioExt, 0.5))}A${n(radioExt)},${n(radioExt)} 0 1 1 ${par(en(radioExt, 0))}Z`
        + `M${par(en(radioInt, 0))}A${n(radioInt)},${n(radioInt)} 0 1 0 ${par(en(radioInt, 0.5))}A${n(radioInt)},${n(radioInt)} 0 1 0 ${par(en(radioInt, 0))}Z`;
    } else {
      d = `M${par(en(radioExt, desde))}A${n(radioExt)},${n(radioExt)} 0 ${grande} 1 ${par(en(radioExt, hasta))}`
        + `L${par(en(radioInt, hasta))}A${n(radioInt)},${n(radioInt)} 0 ${grande} 0 ${par(en(radioInt, desde))}Z`;
    }
    segmentos.push({ indice, fraccion, d, medio: { x: Math.round(medio.x * 100) / 100, y: Math.round(medio.y * 100) / 100 } });
    desde = hasta;
  });
  return segmentos;
}

/** Puntos de una mini línea de tendencia: x reparte los valores a lo ancho; y va de 0 (el máximo) a `alto` (el mínimo). Sin variación, al medio. */
export function puntosTendencia(valores: readonly number[], ancho: number, alto: number): Punto[] {
  const minimo = Math.min(...valores);
  const rango = Math.max(...valores) - minimo;
  return valores.map((v, i) => ({
    x: valores.length === 1 ? ancho / 2 : (ancho * i) / (valores.length - 1),
    y: rango === 0 ? alto / 2 : alto * (1 - (v - minimo) / rango),
  }));
}

/** Trazo de una línea con huecos: cada tramo de puntos seguidos es un trazo; un `null` corta la línea. */
export function rutaLineaConHuecos(puntos: readonly (Punto | null)[]): string {
  const tramos: Punto[][] = [];
  let actual: Punto[] = [];
  for (const p of puntos) {
    if (p === null) {
      if (actual.length > 0) tramos.push(actual);
      actual = [];
    } else actual.push(p);
  }
  if (actual.length > 0) tramos.push(actual);
  return tramos.map(rutaLinea).join('');
}
