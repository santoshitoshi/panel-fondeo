import type { ResumenRubro } from '../../core/rubros.ts';
import { etiquetaRubro } from '../../core/formato.ts';
import { IconoRubro } from './IconoRubro.tsx';
import { ItemNav } from './ItemNav.tsx';

/** Navegación fija: Inicio y los rubros, cada uno con la cantidad de comercios en Riesgo (número y punto, no solo color). */
export function BarraLateral({ rubros }: { rubros: ResumenRubro[] }) {
  return (
    <nav className="barra-lateral" aria-label="Principal">
      <p className="marca">Panel de Fondeo</p>
      <ItemNav href="/">
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 10.5L12 4l8 6.5V20H4z" /><path d="M10 20v-5h4v5" />
        </svg>
        Inicio
      </ItemNav>
      <p className="nav-titulo">Rubros</p>
      {rubros.map((r) => (
        <ItemNav key={r.rubro} href={`/rubro/${r.rubro}`}>
          <IconoRubro rubro={r.rubro} />
          <span className="item-texto">{etiquetaRubro(r.rubro)}</span>
          {r.riesgo > 0 && (
            <span className="item-riesgo" title={`${r.riesgo} en Riesgo`}>
              <i aria-hidden="true" />{r.riesgo}<span className="solo-lectores"> en Riesgo</span>
            </span>
          )}
        </ItemNav>
      ))}
    </nav>
  );
}
