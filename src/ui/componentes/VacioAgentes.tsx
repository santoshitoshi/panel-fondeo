import type { ReactNode } from 'react';

/** Estado vacío de la bandeja y de la actividad (D88): ícono y texto dentro de la tarjeta. */
export function VacioAgentes({ icono, titulo, children }: { icono: ReactNode; titulo: string; children: ReactNode }) {
  return (
    <div className="ag-vacio">
      <span className="ag-vacio-icono" aria-hidden="true">{icono}</span>
      <p><strong>{titulo}</strong>{children}</p>
    </div>
  );
}
