'use client';

import { useId, type KeyboardEvent, type ReactNode } from 'react';
import { IconoBuzon, IconoReloj } from './IconosEnvio.tsx';

export type PestaniaBandeja = 'bandeja' | 'actividad';

type Props = {
  pestania: PestaniaBandeja;
  onPestania: (p: PestaniaBandeja) => void;
  pendientes: number;
  registros: number;
  bandeja: ReactNode;
  actividad: ReactNode;
};

/** Bandeja y actividad en una sola tarjeta con pestañas (D89). Las dos quedan montadas: cambiar de pestaña no pierde el filtro ni lo desplegado. */
export function TarjetaBandeja({ pestania, onPestania, pendientes, registros, bandeja, actividad }: Props) {
  const idBase = useId();
  const pestanias = [
    { id: 'bandeja', titulo: 'Bandeja de aprobación', icono: <IconoBuzon />, cantidad: pendientes, unidad: 'pendientes', contenido: bandeja },
    { id: 'actividad', titulo: 'Actividad', icono: <IconoReloj />, cantidad: registros, unidad: 'registros', contenido: actividad },
  ] as const;

  const alTeclear = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const otra = pestania === 'bandeja' ? 'actividad' : 'bandeja';
    onPestania(otra);
    document.getElementById(`${idBase}-tab-${otra}`)?.focus();
  };

  return (
    <section id="bandeja" className="bj-panel" aria-label="Bandeja de aprobación y actividad">
      <div className="bj-cabeza" data-activa={pestania} role="tablist" aria-label="Bandeja y actividad">
        {pestanias.map((p) => (
          <button
            key={p.id} id={`${idBase}-tab-${p.id}`} type="button" role="tab" className="bj-pestania"
            aria-selected={pestania === p.id} aria-controls={`${idBase}-panel-${p.id}`} tabIndex={pestania === p.id ? 0 : -1}
            onClick={() => onPestania(p.id)} onKeyDown={alTeclear}
          >
            {p.icono}
            {p.titulo}
            <span className="bj-pestania-cuenta">{p.cantidad}<span className="ag-oculto"> {p.unidad}</span></span>
          </button>
        ))}
      </div>
      {pestanias.map((p) => (
        <div key={p.id} id={`${idBase}-panel-${p.id}`} role="tabpanel" aria-labelledby={`${idBase}-tab-${p.id}`} hidden={pestania !== p.id} className={p.id === 'actividad' ? 'bj-actividad' : undefined}>{p.contenido}</div>
      ))}
    </section>
  );
}
