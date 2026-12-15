'use client';

// Dona en SVG propio (D58). La geometría viene calculada del núcleo (`segmentosDona`); acá solo se dibuja y se sigue el puntero.
// Es de cliente solo por la tarjeta que acompaña al puntero. Los números completos van en `etiqueta` y en la leyenda de quien la usa.

import { useState } from 'react';
import type { Punto } from '../../core/grafico.ts';

export type SegmentoVista = {
  /** caja, web, efectivo, tarjeta, online o cripto: elige el color. */
  clave: string;
  d: string;
  etiqueta: string;
  monto: string;
  pct: string;
  medio: Punto;
};

type Props = { segmentos: SegmentoVista[]; centro: { valor: string; texto: string }; etiqueta: string; chica?: boolean };

export function Dona({ segmentos, centro, etiqueta, chica }: Props) {
  const [activo, setActivo] = useState<number | null>(null);
  const s = activo === null ? null : segmentos[activo]!;
  return (
    <div className={chica ? 'dona dona-chica' : 'dona'}>
      <svg viewBox="0 0 100 100" role="img" aria-label={etiqueta} data-activo={activo !== null ? '' : undefined} onPointerLeave={() => setActivo(null)}>
        <circle cx="50" cy="50" r="38" className="dona-pista" />
        {segmentos.map((g, i) => (
          <path key={g.clave} d={g.d} fillRule="evenodd" className={`dona-seg dona-${g.clave}${i === activo ? ' activa' : ''}`} onPointerEnter={() => setActivo(i)} onPointerMove={() => setActivo(i)} />
        ))}
      </svg>
      <div className="dona-centro" aria-hidden="true">
        <strong>{centro.valor}</strong>
        <span>{centro.texto}</span>
      </div>
      {s !== null && (
        <div className="grafico-tarjeta dona-aviso" style={{ left: `${s.medio.x}%`, top: `${s.medio.y}%` }} role="status">
          <strong>{s.etiqueta}</strong>
          <span className="tarjeta-total">{s.monto}</span>
          <span><i className={`punto dona-punto dona-${s.clave}`} /> {s.pct} del total</span>
        </div>
      )}
    </div>
  );
}
