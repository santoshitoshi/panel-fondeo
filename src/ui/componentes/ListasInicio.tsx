import { Enlace } from './Enlace.tsx';
import type { ReactNode } from 'react';
import { etiquetaTipoAlerta, formatearPorcentaje } from '../../core/formato.ts';
import type { Candidato, ComercioEnRiesgo } from '../../core/inicio.ts';
import { etiquetaSector } from '../../core/sectores.ts';
import { BotonLlamar } from './BotonLlamar.tsx';
import { Trazos } from './Casilla.tsx';
import { IconoSector } from './IconoSector.tsx';

// Las tres listas de Inicio: cada una es una tarjeta con título, cantidad y, si no hay nada, "Nada pendiente".

export function Lista({ id, titulo, tono, icono, cantidad, pie, children }: { id: string; titulo: string; tono: string; icono: ReactNode; cantidad: number; pie?: ReactNode; children: ReactNode }) {
  return (
    <section className="lista-inicio" aria-labelledby={id}>
      <header className={`lista-cabeza cinta-lista cinta-${tono}`}>
        <span className={`kpi-sector-icono kpi-${tono}`}>{icono}</span>
        <h2 id={id}>{titulo}</h2>
        <span className="lista-cantidad cinta-cantidad">{cantidad}</span>
      </header>
      {cantidad === 0 ? <p className="lista-vacia">Nada pendiente</p> : <ul className="lista-filas">{children}</ul>}
      {cantidad > 0 && pie}
    </section>
  );
}

const Flecha = () => (
  <svg className="fila-flecha" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 6l6 6-6 6" /></svg>
);

export function RequierenAtencion({ comercios }: { comercios: readonly ComercioEnRiesgo[] }) {
  return (
    <Lista id="lista-atencion" titulo="Requieren atención" tono="riesgo" cantidad={comercios.length}
      icono={<Trazos><circle cx="12" cy="12" r="9" /><path d="M12 7.5v5M12 16v.1" /></Trazos>}>
      {comercios.map((c) => (
        <li key={c.clienteId}>
          <Enlace href={`/comercio/${c.clienteId}`} className={`fila-lista fila-enlace sector-${c.sector}`} data-tic="fila-comercio">
            <span className="fila-principal">
              <span className="fila-nombre">{c.nombre}</span>
              <span className="fila-sector"><IconoSector sector={c.sector} tamano={13} />{etiquetaSector(c.sector)}</span>
              {c.motivos.length > 0 && (
                <span className="alertas">
                  {c.motivos.map((m) => <span key={m} className="chip-severidad severidad-riesgo">{etiquetaTipoAlerta(m)}</span>)}
                </span>
              )}
            </span>
            <Flecha />
          </Enlace>
        </li>
      ))}
    </Lista>
  );
}

export function CandidatosRenovar({ candidatos, telefonos }: { candidatos: readonly Candidato[]; telefonos: Readonly<Record<string, string>> }) {
  return (
    <Lista id="lista-candidatos" titulo="Candidatos a renovar" tono="ok" cantidad={candidatos.length}
      icono={<Trazos><path d="M20 12a8 8 0 1 1-2.3-5.7" /><path d="M20 4v4h-4" /></Trazos>}>
      {candidatos.map((c) => (
        <li key={c.clienteId} className="fila-lista">
          <span className="fila-principal">
            <Enlace href={`/comercio/${c.clienteId}`} className="fila-nombre fila-nombre-enlace" data-tic="fila-comercio">{c.nombre}</Enlace>
            <span className="fila-dato"><strong>{formatearPorcentaje(c.fraccionPagada)}</strong> pagado</span>
          </span>
          <BotonLlamar nombre={c.nombre} telefono={telefonos[c.clienteId] ?? null} />
        </li>
      ))}
    </Lista>
  );
}
