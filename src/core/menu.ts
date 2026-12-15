// Navegación con teclado de un menú (D56): a qué ítem pasa el foco. Función pura.

export type TeclaDeMenu = 'ArrowDown' | 'ArrowUp' | 'Home' | 'End';

/** Índice del ítem que recibe el foco; `actual` es -1 si ninguno lo tiene. Las flechas dan la vuelta. */
export function indiceDeMenu(actual: number, total: number, tecla: TeclaDeMenu): number {
  if (total <= 0) return -1;
  switch (tecla) {
    case 'Home': return 0;
    case 'End': return total - 1;
    case 'ArrowDown': return (actual + 1) % total;
    case 'ArrowUp': return actual <= 0 ? total - 1 : actual - 1;
  }
}
