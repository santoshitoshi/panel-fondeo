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
