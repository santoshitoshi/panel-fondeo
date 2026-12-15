'use client';

// Cobranza semanal de la cartera: por semana, barras de lo esperado (cuotas que vencían) contra lo cobrado. Mismo estilo
// que GraficoVentas (SVG propio a píxeles reales, eje y tarjeta que sigue al puntero); los datos vienen calculados del núcleo.

import { useEffect, useRef, useState, type PointerEvent } from 'react';
import type { SemanaCobranza } from '../../core/cobranza.ts';
import { formatearCentavos, formatearFechaLarga, formatearPorcentaje } from '../../core/formato.ts';
import { maximoDelEje } from '../../core/grafico.ts';

const ANCHO_INICIAL = 720;
const ANCHO_MINIMO = 280;
const ALTO = 240;
const MARGEN = { izq: 80, der: 10, arriba: 12, abajo: 28 };

/** '2026-12-07' -> "7 dic". */
const diaCorto = (fecha: string) => formatearFechaLarga(fecha).split(' ').slice(0, 2).join(' ');

export function GraficoCobranza({ semanas }: { semanas: SemanaCobranza[] }) {
  const [activo, setActivo] = useState<number | null>(null);
  const [ancho, setAncho] = useState(ANCHO_INICIAL);
  const lienzo = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = lienzo.current;
    if (el === null) return;
    const medir = () => setAncho(Math.max(ANCHO_MINIMO, Math.round(el.clientWidth)));
    medir();
    const observador = new ResizeObserver(medir);
    observador.observe(el);
    return () => observador.disconnect();
  }, []);

  const util = { ancho: ancho - MARGEN.izq - MARGEN.der, alto: ALTO - MARGEN.arriba - MARGEN.abajo };
  const tope = maximoDelEje(Math.max(...semanas.map((s) => Math.max(s.esperado, s.cobrado))));
  const paso = util.ancho / semanas.length;
  const y = (valor: number) => MARGEN.arriba + util.alto * (1 - valor / tope);
  const grosor = Math.max(6, Math.min(34, paso * 0.32));
  const totales = semanas.reduce((t, s) => ({ esperado: t.esperado + s.esperado, cobrado: t.cobrado + s.cobrado }), { esperado: 0, cobrado: 0 });

  const alMover = (e: PointerEvent<SVGSVGElement>) => {
    const caja = e.currentTarget.getBoundingClientRect();
    const i = Math.floor(((e.clientX - caja.left) / caja.width * ancho - MARGEN.izq) / paso);
    setActivo(i >= 0 && i < semanas.length ? i : null);
  };

  const semana = activo === null ? null : semanas[activo]!;
  const centro = (i: number) => MARGEN.izq + (i + 0.5) * paso;
  const aLaDerecha = activo !== null && activo < semanas.length * 0.6;

  return (
    <figure className="grafico">
      <div className="grafico-lienzo" ref={lienzo}>
        <svg viewBox={`0 0 ${ancho} ${ALTO}`} role="img" aria-label={`Cobranza de las últimas ${semanas.length} semanas: esperado ${formatearCentavos(totales.esperado)}, cobrado ${formatearCentavos(totales.cobrado)}`}
          data-activo={activo !== null ? '' : undefined} onPointerMove={alMover} onPointerLeave={() => setActivo(null)}>
          {[0, tope / 2, tope].map((m) => (
            <g key={m}>
              <line x1={MARGEN.izq} x2={ancho - MARGEN.der} y1={y(m)} y2={y(m)} className={m === 0 ? 'grafico-base' : 'grafico-eje'} />
              <text x={MARGEN.izq - 6} y={y(m) + 4.5} textAnchor="end" className="grafico-texto">{formatearCentavos(Math.round(m))}</text>
            </g>
          ))}
          {activo !== null && <rect x={MARGEN.izq + activo * paso} y={MARGEN.arriba} width={paso} height={util.alto} className="grafico-banda" />}
          {semanas.map((s, i) => (
            <g key={s.inicio} className={`barra${i === activo ? ' activa' : ''}`}>
              <rect x={centro(i) - grosor - 1} width={grosor} y={y(s.esperado)} height={y(0) - y(s.esperado)} rx="2" className="barra-esperado" />
              <rect x={centro(i) + 1} width={grosor} y={y(s.cobrado)} height={y(0) - y(s.cobrado)} rx="2" className="barra-cobrado" />
              <text x={centro(i)} y={ALTO - 8} textAnchor="middle" className="grafico-texto">{diaCorto(s.inicio)}</text>
            </g>
          ))}
        </svg>
        {semana !== null && activo !== null && (
          <div className={`grafico-tarjeta ${aLaDerecha ? 'a-la-derecha' : 'a-la-izquierda'}`} style={{ left: `${(centro(activo) / ancho) * 100}%` }} role="status">
            <strong>{diaCorto(semana.inicio)} al {formatearFechaLarga(semana.fin)}{activo === semanas.length - 1 ? ' · semana en curso' : ''}</strong>
            <span className="tarjeta-total">{semana.esperado === 0 ? 'Sin cuotas por vencer' : `${formatearPorcentaje(semana.cobrado / semana.esperado)} de lo esperado`}</span>
            <span><i className="punto punto-esperado" /> Esperado {formatearCentavos(semana.esperado)}</span>
            <span><i className="punto punto-cobrado" /> Cobrado {formatearCentavos(semana.cobrado)}</span>
          </div>
        )}
      </div>
      <figcaption className="leyenda">
        <span><i className="punto punto-esperado" /> Esperado <strong>{formatearCentavos(totales.esperado)}</strong></span>
        <span><i className="punto punto-cobrado" /> Cobrado <strong>{formatearCentavos(totales.cobrado)}</strong></span>
      </figcaption>
    </figure>
  );
}
