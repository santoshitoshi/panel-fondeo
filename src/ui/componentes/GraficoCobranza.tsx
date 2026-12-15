'use client';

// Cobranza semanal de la cartera: por semana, barras de lo esperado (cuotas que vencían) contra lo cobrado, y una línea con el
// % de cobranza de la semana en el eje derecho (0 a 100%; si se cobró más de lo esperado la línea se queda en 100%, el dato exacto
// está en la tarjeta). Mismo estilo
// que GraficoVentas (SVG propio a píxeles reales, eje y tarjeta que sigue al puntero); los datos vienen calculados del núcleo.

import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { porcentajeCobranza, type SemanaCobranza } from '../../core/cobranza.ts';
import { formatearCentavos, formatearFechaLarga, formatearPorcentaje } from '../../core/formato.ts';
import { maximoDelEje, rutaLineaConHuecos } from '../../core/grafico.ts';
import { useEscala } from '../preferencias/almacen.ts';

const ANCHO_INICIAL = 720;
const ANCHO_MINIMO = 280;
const ALTO_BASE = 240;
const MARGEN_BASE = { izq: 80, der: 46, arriba: 12, abajo: 28 };

/** '2026-12-07' -> "7 dic". */
const diaCorto = (fecha: string) => formatearFechaLarga(fecha).split(' ').slice(0, 2).join(' ');

export function GraficoCobranza({ semanas }: { semanas: SemanaCobranza[] }) {
  const esc = useEscala(); // con letra más grande, márgenes y alto crecen igual (el lienzo se dibuja en píxeles reales)
  const ALTO = ALTO_BASE * esc;
  const MARGEN = { izq: MARGEN_BASE.izq * esc, der: MARGEN_BASE.der * esc, arriba: MARGEN_BASE.arriba * esc, abajo: MARGEN_BASE.abajo * esc };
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
  const yPct = (fraccion: number) => MARGEN.arriba + util.alto * (1 - Math.min(1, Math.max(0, fraccion)));
  const cadaCuantas = Math.max(1, Math.ceil(48 / paso)); // con muchas semanas las etiquetas del eje x se saltean para que no se pisen
  const grosor = Math.max(6, Math.min(34, paso * 0.32));
  const centro = (i: number) => MARGEN.izq + (i + 0.5) * paso;
  const porcentajes = semanas.map(porcentajeCobranza);
  const trazoPorcentaje = rutaLineaConHuecos(porcentajes.map((f, i) => (f === null ? null : { x: centro(i), y: yPct(f) })));
  const totales = semanas.reduce((t, s) => ({ esperado: t.esperado + s.esperado, cobrado: t.cobrado + s.cobrado }), { esperado: 0, cobrado: 0 });

  const alMover = (e: PointerEvent<SVGSVGElement>) => {
    const caja = e.currentTarget.getBoundingClientRect();
    const i = Math.floor(((e.clientX - caja.left) / caja.width * ancho - MARGEN.izq) / paso);
    setActivo(i >= 0 && i < semanas.length ? i : null);
  };

  const semana = activo === null ? null : semanas[activo]!;
  const aLaDerecha = activo !== null && activo < semanas.length * 0.6;

  return (
    <figure className="grafico">
      <div className="grafico-lienzo" ref={lienzo}>
        <svg viewBox={`0 0 ${ancho} ${ALTO}`} role="img" aria-label={`Cobranza de las últimas ${semanas.length} semanas: esperado ${formatearCentavos(totales.esperado)}, cobrado ${formatearCentavos(totales.cobrado)}`}
          data-activo={activo !== null ? '' : undefined} onPointerMove={alMover} onPointerLeave={() => setActivo(null)}>
          {[0, tope / 2, tope].map((m) => (
            <g key={m}>
              <line x1={MARGEN.izq} x2={ancho - MARGEN.der} y1={y(m)} y2={y(m)} className={m === 0 ? 'grafico-base' : 'grafico-eje'} />
              <text x={MARGEN.izq - 6 * esc} y={y(m) + 4.5 * esc} textAnchor="end" className="grafico-texto">{formatearCentavos(Math.round(m))}</text>
            </g>
          ))}
          {activo !== null && <rect x={MARGEN.izq + activo * paso} y={MARGEN.arriba} width={paso} height={util.alto} className="grafico-banda" />}
          {semanas.map((s, i) => (
            <g key={s.inicio} className={`barra${i === activo ? ' activa' : ''}`}>
              <rect x={centro(i) - grosor - 1} width={grosor} y={y(s.esperado)} height={y(0) - y(s.esperado)} rx="2" className="barra-esperado" />
              <rect x={centro(i) + 1} width={grosor} y={y(s.cobrado)} height={y(0) - y(s.cobrado)} rx="2" className="barra-cobrado" />
              {(semanas.length - 1 - i) % cadaCuantas === 0 && <text x={centro(i)} y={ALTO - 8 * esc} textAnchor="middle" className="grafico-texto">{diaCorto(s.inicio)}</text>}
            </g>
          ))}
          {[0, 0.5, 1].map((f) => <text key={f} x={ancho - MARGEN.der + 6 * esc} y={yPct(f) + 4.5 * esc} className="grafico-texto">{Math.round(f * 100)}%</text>)}
          <path d={trazoPorcentaje} className="grafico-porcentaje" />
          {porcentajes.map((f, i) => f !== null && <circle key={semanas[i]!.inicio} cx={centro(i)} cy={yPct(f)} r={i === activo ? 4 : 3} className="grafico-porcentaje-punto" />)}
        </svg>
        {semana !== null && activo !== null && (
          <div className={`grafico-tarjeta ${aLaDerecha ? 'a-la-derecha' : 'a-la-izquierda'}`} style={{ left: `${(centro(activo) / ancho) * 100}%` }} role="status">
            <strong>{diaCorto(semana.inicio)} al {formatearFechaLarga(semana.fin)}{activo === semanas.length - 1 ? ' · semana en curso' : ''}</strong>
            <span className="tarjeta-total">{porcentajes[activo] === null ? 'Sin cuotas por vencer' : `${formatearPorcentaje(porcentajes[activo]!)} de lo esperado`}</span>
            <span><i className="punto punto-esperado" /> Esperado {formatearCentavos(semana.esperado)}</span>
            <span><i className="punto punto-cobrado" /> Cobrado {formatearCentavos(semana.cobrado)}</span>
          </div>
        )}
      </div>
      <figcaption className="leyenda">
        <span><i className="punto punto-esperado" /> Esperado <strong>{formatearCentavos(totales.esperado)}</strong></span>
        <span><i className="punto punto-cobrado" /> Cobrado <strong>{formatearCentavos(totales.cobrado)}</strong></span>
        <span><i className="trazo-porcentaje" /> % de cobranza (eje derecho)</span>
      </figcaption>
    </figure>
  );
}
