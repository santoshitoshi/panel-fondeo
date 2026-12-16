import Image from 'next/image';
import logo from '../../../public/fondos/logo-b2b-fondo-oscuro.png';
import { etiquetaSector, type ResumenSector } from '../../core/sectores.ts';
import { IconoSector } from './IconoSector.tsx';
import { ItemNav } from './ItemNav.tsx';
import type { Sesion } from '../../core/sesion.ts';
import { FondoVivo, IndicadorActivo } from './BarraFlotante.tsx';
import { IconoAgentes } from './Cabecera.tsx';
import { inicialesDe } from '../../core/perfil.ts';
import { nombreDe } from '../../core/nombresDemo.ts';
import { MenuPerfil } from './MenuPerfil.tsx';

/** Navegación fija: Inicio y los sectores, cada uno con la cantidad de comercios en Riesgo (número y punto, no solo color). */
export function BarraLateral({ sectores, sesion }: { sectores: ResumenSector[]; sesion: Sesion }) {
  return (
    <nav className="bl-barra" aria-label="Principal">
      <FondoVivo />
      <span className="bf-filo" aria-hidden="true" />
      <div className="bf-lista">
        <IndicadorActivo />
        <p className="bl-marca"><Image src={logo} alt="B2B" className="b2b-logo-nav" />Panel de Fondeo</p>
        <ItemNav href="/">
          <span className="bl-icono rubro-inicio"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 10.5L12 4l8 6.5V20H4z" /><path d="M10 20v-5h4v5" />
          </svg></span>
          Inicio
        </ItemNav>
        <ItemNav href="/agentes">
          <span className="bl-icono rubro-agentes"><IconoAgentes /></span>
          Agentes
        </ItemNav>
        <p className="bl-titulo">Sectores</p>
        {sectores.map((r) => (
          <ItemNav key={r.sector} href={`/sector/${r.sector}`}>
            <span className={`bl-icono sector-${r.sector}`}><IconoSector sector={r.sector} tamano={18} /></span>
            <span className="bl-texto">{etiquetaSector(r.sector)}</span>
            {r.riesgo > 0 && (
              <span className="bl-riesgo" title={`${r.riesgo} en Riesgo`}>
                {r.riesgo}<span className="solo-lectores"> en Riesgo</span>
              </span>
            )}
          </ItemNav>
        ))}
        <div className="bl-pie"><MenuPerfil nombre={nombreDe(sesion.usuario)} iniciales={inicialesDe(nombreDe(sesion.usuario))} rol={sesion.rol} /></div>
      </div>
    </nav>
  );
}
