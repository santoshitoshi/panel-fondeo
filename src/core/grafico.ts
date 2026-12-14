// Escala del eje Y del gráfico de ventas. Función pura, en centavos.

const PASOS = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];

/** El menor "valor lindo" (1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8 por una potencia de 10) que no queda bajo el máximo. Sin ventas: 100. */
export function maximoDelEje(maximo: number): number {
  if (maximo <= 0) return 100;
  const potencia = 10 ** Math.floor(Math.log10(maximo));
  const paso = PASOS.find((m) => Math.round(m * potencia) >= maximo)!;
  return Math.round(paso * potencia);
}
