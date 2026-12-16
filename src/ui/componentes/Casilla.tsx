import type { ReactNode } from 'react';
import type { Tono } from './TarjetaKpi.tsx';

export const Trazos = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">{children}</svg>
);

/** Dato con ícono, etiqueta y valor sobre fondo suave: va dentro de un `<dl className="casillas-prestamo">`. */
export function Casilla({ icono, etiqueta, tono, fuerte, grande, ancha, children }: { icono: ReactNode; etiqueta: string; tono?: Tono; fuerte?: boolean; grande?: boolean; ancha?: boolean; children: ReactNode }) {
  const clase = ['casilla-prestamo', tono && `kb-casilla kb-${tono}`, fuerte && 'kb-fuerte', grande && 'casilla-grande', ancha && 'casilla-ancha'].filter(Boolean).join(' ');
  return (
    <div className={clase}>
      <span className="casilla-icono">{icono}</span>
      <dt>{etiqueta}</dt>
      <dd>{children}</dd>
    </div>
  );
}
