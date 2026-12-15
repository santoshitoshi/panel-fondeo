import { etiquetaSector, type ResumenSector } from '../../core/sectores.ts';
import { IconoSector } from './IconoSector.tsx';
import { ItemNav } from './ItemNav.tsx';
import { salir } from '../sesion/acciones.ts';

/** Navegación fija: Inicio y los sectores, cada uno con la cantidad de comercios en Riesgo (número y punto, no solo color). */
export function BarraLateral({ sectores }: { sectores: ResumenSector[] }) {
  return (
    <nav className="barra-lateral" aria-label="Principal">
      <p className="marca">Panel de Fondeo</p>
      <ItemNav href="/">
        <span className="icono-nav rubro-inicio"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 10.5L12 4l8 6.5V20H4z" /><path d="M10 20v-5h4v5" />
        </svg></span>
        Inicio
      </ItemNav>
      <p className="nav-titulo">Sectores</p>
      {sectores.map((r) => (
        <ItemNav key={r.sector} href={`/sector/${r.sector}`}>
          <span className={`icono-nav sector-${r.sector}`}><IconoSector sector={r.sector} tamano={18} /></span>
          <span className="item-texto">{etiquetaSector(r.sector)}</span>
          {r.riesgo > 0 && (
            <span className="item-riesgo" title={`${r.riesgo} en Riesgo`}>
              {r.riesgo}<span className="solo-lectores"> en Riesgo</span>
            </span>
          )}
        </ItemNav>
      ))}
      <div className="pie-nav">
        <div className="usuario-nav">
          <span className="avatar-nav" aria-hidden="true">AN</span>
          <span><strong>Analista</strong><span>Demo</span></span>
        </div>
      <form action={salir} className="salir">
        <button type="submit" className="item-nav item-salir">
          <span className="icono-nav"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 4H5v16h4" /><path d="M16 8l4 4-4 4" /><path d="M20 12H9" />
          </svg></span>
          Salir
        </button>
      </form>
      </div>
    </nav>
  );
}
