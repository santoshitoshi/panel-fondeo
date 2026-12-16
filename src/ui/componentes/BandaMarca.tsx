import type { ReactNode } from 'react';

/** Encabezado sobre el banner de la marca (D92): lo usan Inicio y Agentes (D103). Los estilos viven en `.mb-banda`; `className` solo acomoda el contenido. */
export function BandaMarca({ className, children }: { className: string; children: ReactNode }) {
  return <header className={`mb-banda ${className}`}>{children}</header>;
}
