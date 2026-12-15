import Link from 'next/link';
import type { ReactNode } from 'react';
import type { Sector } from '../../domain/types.ts';
import { etiquetaSector } from '../../core/sectores.ts';
import { Trazos } from './Casilla.tsx';
import { IconoSector } from './IconoSector.tsx';

// Piezas del encabezado de las pantallas de Sector y de Detalle (D61): migas de pan, chips y los íconos de sus botones.

export const IconoCalendario = () => <Trazos><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M4 10h16M8 3v4M16 3v4" /></Trazos>;
export const IconoGrilla = () => <Trazos><rect x="4" y="4" width="7" height="7" rx="1.5" /><rect x="13" y="4" width="7" height="7" rx="1.5" /><rect x="4" y="13" width="7" height="7" rx="1.5" /><rect x="13" y="13" width="7" height="7" rx="1.5" /></Trazos>;
export const IconoParlante = () => <Trazos><path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z" /><path d="M15.5 9.5a3.5 3.5 0 010 5M18 7a7 7 0 010 10" /></Trazos>;
export const IconoParlanteSilencio = () => <Trazos><path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z" /><path d="M16 9.5l5 5M21 9.5l-5 5" /></Trazos>;
export const IconoDescarga = () => <Trazos><path d="M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19h14" /></Trazos>;

export const IconoDestello = () => <Trazos><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z" /><path d="M19 15.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z" /></Trazos>;
export const IconoAgentes = () => <Trazos><rect x="5" y="8" width="14" height="11" rx="3" /><path d="M12 4v4M9.5 13.5h.01M14.5 13.5h.01M9.5 16.5h5" /></Trazos>;
export const IconoCerrar = () => <Trazos><path d="M6 6l12 12M18 6L6 18" /></Trazos>;

export type Miga = { texto: string; href?: string; icono?: ReactNode };

/** Ruta de navegación: todo enlaza salvo el último, que es la pantalla actual. */
export function Migas({ items }: { items: readonly Miga[] }) {
  return (
    <nav aria-label="Ruta de navegación" className="migas">
      <ol>
        {items.map((m, i) => {
          const actual = i === items.length - 1;
          const cuerpo = <>{m.icono !== undefined && <span className="migas-icono" aria-hidden="true">{m.icono}</span>}{m.texto}</>;
          return (
            <li key={m.texto} className={actual ? 'miga-actual' : undefined}>
              {actual || m.href === undefined ? <span aria-current={actual ? 'page' : undefined}>{cuerpo}</span> : <Link href={m.href}>{cuerpo}</Link>}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export const migaInicio: Miga = { texto: 'Inicio', href: '/' };

export function migaSector(sector: Sector, href?: string): Miga {
  const icono = <IconoSector sector={sector} tamano={14} />;
  return href === undefined ? { texto: etiquetaSector(sector), icono } : { texto: etiquetaSector(sector), href, icono };
}

export function ChipSector({ sector }: { sector: Sector }) {
  return <span className="chip-dato chip-sector"><IconoSector sector={sector} tamano={14} />{etiquetaSector(sector)}</span>;
}

export function ChipCorte({ fecha }: { fecha: string }) {
  return <span className="chip-dato"><IconoCalendario />Corte {fecha}</span>;
}

export function ChipTexto({ children }: { children: ReactNode }) {
  return <span className="chip-dato">{children}</span>;
}
