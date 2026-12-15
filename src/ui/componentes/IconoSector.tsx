import type { Sector } from '../../domain/types.ts';

const TRAZOS: Record<Sector, string[]> = {
  agropecuario: ['M5 19c0-8 5-14 14-14 0 9-5.5 14-14 14z', 'M5 19L14 10'],
  gastronomia: ['M6 3v6a2 2 0 0 0 4 0V3', 'M8 11v10', 'M17 3c-2 1.5-3 4-3 7h3v11'],
  minorista: ['M5 8h14l-1 12H6L5 8z', 'M9 8V6a3 3 0 0 1 6 0v2'], // bolsa de compras
  salud: ['M10 4h4v6h6v4h-6v6h-4v-6H4v-4h6z'], // cruz
  turismo: ['M12 21s-6-5.5-6-10a6 6 0 0 1 12 0c0 4.5-6 10-6 10z', 'M12 11.5a1.8 1.8 0 1 0 0-.01'], // alfiler de mapa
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
