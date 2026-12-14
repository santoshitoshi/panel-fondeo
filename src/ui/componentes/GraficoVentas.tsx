'use client';

// Ventas diarias por canal (barras apiladas) con el promedio móvil encima, en SVG propio (D24).
// Es de cliente solo para la tarjeta que sigue al puntero; el resto (escala, promedio, totales) viene calculado del núcleo.

import { useState, type PointerEvent } from 'react';
import type { PuntoDiario } from '../../core/metricas.ts';
import { formatearCentavos, formatearFechaLarga } from '../../core/formato.ts';
import { maximoDelEje } from '../../core/grafico.ts';

const ANCHO = 720;
const ALTO = 220;
const MARGEN = { izq: 64, der: 8, arriba: 10, abajo: 22 };
const UTIL = { ancho: ANCHO - MARGEN.izq - MARGEN.der, alto: ALTO - MARGEN.arriba - MARGEN.abajo };

type Props = { serie: PuntoDiario[]; promedio: (number | null)[]; totales: { caja: number; web: number }; ventana: number };

export function GraficoVentas({ serie, promedio, totales, ventana }: Props) {
  const [activo, setActivo] = useState<number | null>(null);
  const tope = maximoDelEje(Math.max(0, ...serie.map((p) => p.caja + p.web)));
  const paso = UTIL.ancho / serie.length;
  const y = (valor: number) => MARGEN.arriba + UTIL.alto * (1 - valor / tope);
  const xCentro = (i: number) => MARGEN.izq + (i + 0.5) * paso;

  const alMover = (e: PointerEvent<SVGSVGElement>) => {
    const caja = e.currentTarget.getBoundingClientRect();
    const i = Math.floor(((e.clientX - caja.left) / caja.width * ANCHO - MARGEN.izq) / paso);
    setActivo(i >= 0 && i < serie.length ? i : null);
  };

  const puntos = promedio.flatMap((m, i) => (m === null ? [] : [{ i, m }]));
  const linea = puntos.map(({ i, m }) => `${xCentro(i).toFixed(1)},${y(m).toFixed(1)}`).join(' ');
  const etiquetasX = [0, Math.floor(serie.length / 2), serie.length - 1];
  const dia = activo === null ? null : serie[activo]!;
  const mediaDia = activo === null ? null : promedio[activo];
  const aLaDerecha = activo !== null && activo < serie.length * 0.6;

  return (
    <figure className="grafico">
      <div className="grafico-lienzo">
        <svg
          viewBox={`0 0 ${ANCHO} ${ALTO}`} role="img" aria-label="Ventas diarias de los últimos 90 días, caja y web, con el promedio de 7 días"
          data-activo={activo !== null ? '' : undefined} onPointerMove={alMover} onPointerLeave={() => setActivo(null)}
        >
          <defs>
            <linearGradient id="grad-caja" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#6366f1" /><stop offset="1" stopColor="#4338ca" /></linearGradient>
            <linearGradient id="grad-web" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#c4b5fd" /><stop offset="1" stopColor="#a78bfa" /></linearGradient>
          </defs>
          {[0, tope / 2, tope].map((m) => (
            <g key={m}>
              <line x1={MARGEN.izq} x2={ANCHO - MARGEN.der} y1={y(m)} y2={y(m)} className={m === 0 ? 'grafico-base' : 'grafico-eje'} />
              <text x={MARGEN.izq - 6} y={y(m) + 4} textAnchor="end" className="grafico-texto">{formatearCentavos(Math.round(m))}</text>
            </g>
          ))}
          {activo !== null && <rect x={MARGEN.izq + activo * paso} y={MARGEN.arriba} width={paso} height={UTIL.alto} className="grafico-banda" />}
          {serie.map((p, i) => {
            const x = MARGEN.izq + i * paso;
            const ancho = Math.max(1, paso - 1.2);
            return (
              <g key={p.fecha} className={`barra${i === activo ? ' activa' : ''}`}>
                <rect x={x + 0.6} width={ancho} y={y(p.caja)} height={y(0) - y(p.caja)} rx="1.5" fill="url(#grad-caja)" />
                {p.web > 0 && <rect x={x + 0.6} width={ancho} y={y(p.caja + p.web)} height={y(p.caja) - y(p.caja + p.web)} rx="1.5" fill="url(#grad-web)" />}
              </g>
            );
          })}
          <polyline points={linea} className="grafico-promedio" />
          {puntos.filter(({ i }) => i % 7 === 6 || i === serie.length - 1 || i === activo).map(({ i, m }) => (
            <circle key={i} cx={xCentro(i)} cy={y(m)} r={i === activo ? 3.4 : 2.2} className="grafico-punto" />
          ))}
          {etiquetasX.map((i, k) => (
            <text key={i} y={ALTO - 6} className="grafico-texto" textAnchor={k === 0 ? 'start' : k === 1 ? 'middle' : 'end'}
              x={MARGEN.izq + (k === 0 ? 0 : k === 1 ? (i + 0.5) * paso : serie.length * paso)}>
              {formatearFechaLarga(serie[i]!.fecha)}
            </text>
          ))}
        </svg>
        {dia !== null && activo !== null && (
          <div className={`grafico-tarjeta ${aLaDerecha ? 'a-la-derecha' : 'a-la-izquierda'}`} style={{ left: `${(xCentro(activo) / ANCHO) * 100}%` }} role="status">
            <strong>{formatearFechaLarga(dia.fecha)}</strong>
            <span className="tarjeta-total">{formatearCentavos(dia.caja + dia.web)}</span>
            <span><i className="punto punto-caja" /> Caja {formatearCentavos(dia.caja)}</span>
            <span><i className="punto punto-web" /> Web {formatearCentavos(dia.web)}</span>
            {mediaDia !== null && mediaDia !== undefined && <span><i className="trazo-promedio" /> Promedio {ventana} días {formatearCentavos(mediaDia)}</span>}
          </div>
        )}
      </div>
      <figcaption className="leyenda">
        <span><i className="punto punto-caja" /> Caja <strong>{formatearCentavos(totales.caja)}</strong></span>
        <span><i className="punto punto-web" /> Web <strong>{formatearCentavos(totales.web)}</strong></span>
        <span><i className="trazo-promedio" /> Promedio de {ventana} días</span>
      </figcaption>
    </figure>
  );
}
