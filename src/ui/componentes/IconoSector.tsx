import type { Sector } from '../../domain/types.ts';

const TRAZOS: Record<Sector, string[]> = {
  agropecuario: ['M5 19c0-8 5-14 14-14 0 9-5.5 14-14 14z', 'M5 19L14 10'],
  gastronomia: ['M6 3v6a2 2 0 0 0 4 0V3', 'M8 11v10', 'M17 3c-2 1.5-3 4-3 7h3v11'],
  servicios: ['M8.2 8.2l11.8 10', 'M8.2 15.8L20 6', 'M6 9a2.5 2.5 0 1 0 0-.01', 'M6 18a2.5 2.5 0 1 0 0-.01'],
};

/** Ícono de línea de cada sector: decorativo, el nombre siempre va al lado. */
export function IconoSector({ sector, tamano = 20 }: { sector: Sector; tamano?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={tamano} height={tamano} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      {TRAZOS[sector].map((d) => <path key={d} d={d} />)}
    </svg>
  );
}
