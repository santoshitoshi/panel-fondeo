'use client';

// Totales de Inicio (D55): una tarjeta con el total y una mini barra por estado; al tocarla se despliegan las tres de estado.
import { useId, useState } from 'react';
import { IconoEstado } from './EstadoEtiqueta.tsx';
import { etiquetaEstado } from '../../core/formato.ts';
import type { TotalesCartera } from '../../core/rubros.ts';

const ESTADOS = [
  { clave: 'riesgo', etiqueta: 'Riesgo', titulo: 'En Riesgo' },
  { clave: 'atencion', etiqueta: 'Atención', titulo: 'En Atención' },
  { clave: 'ok', etiqueta: etiquetaEstado('ok'), titulo: 'Estable' },
] as const;

export function TotalesInicio({ totales }: { totales: TotalesCartera }) {
  const [abierto, setAbierto] = useState(false);
  const idEstados = useId();
  return (
    <div className="totales" data-abierto={abierto}>
      <button type="button" className="total total-general" aria-expanded={abierto} aria-controls={idEstados} onClick={() => setAbierto((a) => !a)}>
        <span className="total-cabeza">
          <span>Comercios totales</span>
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 9l1.5-5h13L20 9" /><path d="M5 9v11h14V9" /><path d="M4 9a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0A2.7 2.7 0 0 0 20 9" />
          </svg>
        </span>
        <span className="total-numero">{totales.comercios}</span>
        <span className="barra-estados" role="img" aria-label={`${totales.riesgo} en Riesgo, ${totales.atencion} en Atención, ${totales.ok} Estable`}>
          {ESTADOS.map(({ clave }) => totales[clave] > 0 && <i key={clave} className={`segmento segmento-${clave}`} style={{ flexGrow: totales[clave] }} />)}
        </span>
        <span className="total-mini">
          {ESTADOS.map(({ clave, etiqueta }) => (
            <span key={clave} className={`estado-${clave}`}><strong>{totales[clave]}</strong> {etiqueta}</span>
          ))}
          <svg className="total-flecha" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 6l6 6-6 6" /></svg>
        </span>
      </button>
      <div id={idEstados} className="totales-estados" role="group" aria-label="Comercios por estado">
        {ESTADOS.map(({ clave, etiqueta, titulo }, i) => (
          <div key={clave} className={`total total-estado estado-${clave}`} style={{ '--orden': i } as React.CSSProperties}>
            <span className="total-cabeza"><span>{titulo}</span><IconoEstado estado={clave} tamano={20} /></span>
            <span className="total-numero">{totales[clave]}</span>
            <span className="chip-estado"><IconoEstado estado={clave} tamano={12} /> {etiqueta}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
