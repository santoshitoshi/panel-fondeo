import type { Rubro } from '../../domain/types.ts';

const TRAZOS: Record<Rubro, string[]> = {
  ganaderia: ['M5 19c0-8 5-14 14-14 0 9-5.5 14-14 14z', 'M5 19L14 10'],
  lavadero: ['M12 3c3 4 6 7 6 10.5a6 6 0 0 1-12 0C6 10 9 7 12 3z'],
  restaurante: ['M6 3v6a2 2 0 0 0 4 0V3', 'M8 11v10', 'M17 3c-2 1.5-3 4-3 7h3v11'],
  salon: ['M8.2 8.2l11.8 10', 'M8.2 15.8L20 6', 'M6 9a2.5 2.5 0 1 0 0-.01', 'M6 18a2.5 2.5 0 1 0 0-.01'],
};

/** Ícono de línea de cada rubro: decorativo, el nombre siempre va al lado. */
export function IconoRubro({ rubro, tamano = 20 }: { rubro: Rubro; tamano?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={tamano} height={tamano} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      {TRAZOS[rubro].map((d) => <path key={d} d={d} />)}
    </svg>
  );
}
