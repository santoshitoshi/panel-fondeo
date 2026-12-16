'use client';

// Ventas diarias por canal con el promedio móvil encima, en SVG propio (D24): barras apiladas, líneas o área apilada (D58).
// Es de cliente solo para la tarjeta que sigue al puntero; el resto (escala, promedio, totales) viene calculado del núcleo.

import { useEffect, useRef, useState, type PointerEvent } from 'react';
import type { PuntoDiario } from '../../core/metricas.ts';
import { formatearCentavos, formatearFechaLarga } from '../../core/formato.ts';
import { maximoDelEje, picoDeVentas, rutaArea, rutaLinea, type Punto } from '../../core/grafico.ts';
import type { TipoVentas } from '../../core/periodo.ts';
import { useEscala } from '../preferencias/almacen.ts';

const ANCHO_INICIAL = 720;
const ANCHO_MINIMO = 200;
const ALTO_MINIMO = 200;
const ALTO_MAXIMO = 340;
const MARGEN_BASE = { izq: 80, der: 10, arriba: 12, abajo: 28 };

type Props = { serie: PuntoDiario[]; promedio: (number | null)[]; totales: { caja: number; web: number }; ventana: number; tipo: TipoVentas };

const DESCRIPCION: Record<TipoVentas, string> = { barras: 'en barras apiladas', lineas: 'en líneas', area: 'en áreas apiladas' };

export function GraficoVentas({ serie, promedio, totales, ventana, tipo }: Props) {
  const esc = useEscala(); // con letra más grande, márgenes y alto crecen igual (el lienzo se dibuja en píxeles reales)
  const MARGEN = { izq: MARGEN_BASE.izq * esc, der: MARGEN_BASE.der * esc, arriba: MARGEN_BASE.arriba * esc, abajo: MARGEN_BASE.abajo * esc };
  const [activo, setActivo] = useState<number | null>(null);
  // El lienzo se dibuja en píxeles reales del ancho de su tarjeta: el texto no se achica y la altura no baja del mínimo legible.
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
  const ANCHO = ancho;
  const ALTO = Math.round(Math.min(ALTO_MAXIMO * esc, Math.max(ALTO_MINIMO * esc, ancho * 0.3)));
  const UTIL = { ancho: ANCHO - MARGEN.izq - MARGEN.der, alto: ALTO - MARGEN.arriba - MARGEN.abajo };
  const tope = maximoDelEje(picoDeVentas(serie, promedio, tipo !== 'lineas'));
  const paso = UTIL.ancho / serie.length;
  const y = (valor: number) => MARGEN.arriba + UTIL.alto * (1 - valor / tope);
  const xCentro = (i: number) => MARGEN.izq + (i + 0.5) * paso;

  const alMover = (e: PointerEvent<SVGSVGElement>) => {
    const caja = e.currentTarget.getBoundingClientRect();
    const i = Math.floor(((e.clientX - caja.left) / caja.width * ANCHO - MARGEN.izq) / paso);
    setActivo(i >= 0 && i < serie.length ? i : null);
  };

  const puntos = promedio.flatMap((m, i) => (m === null ? [] : [{ i, m }]));
  const aPunto = (i: number, valor: number): Punto => ({ x: xCentro(i), y: y(valor) });
  const rutaPromedio = rutaLinea(puntos.map(({ i, m }) => aPunto(i, m)));
  const topes = {
    caja: serie.map((p, i) => aPunto(i, p.caja)),
    web: serie.map((p, i) => aPunto(i, p.web)),
    total: serie.map((p, i) => aPunto(i, p.caja + p.web)),
    base: serie.map((_, i) => aPunto(i, 0)),
  };
  const etiquetasX = [0, Math.floor(serie.length / 2), serie.length - 1];
  // En un lienzo angosto (celular) las tres fechas completas se pisan: van sin el año (D130).
  const fechaDelEje = (f: string) => (UTIL.ancho < 330 * esc ? formatearFechaLarga(f).split(' ').slice(0, 2).join(' ') : formatearFechaLarga(f));
  const dia = activo === null ? null : serie[activo]!;
  const mediaDia = activo === null ? null : promedio[activo];
  const aLaDerecha = activo !== null && activo < serie.length * 0.6;

  return (
    <figure className="grafico">
      <div className="grafico-lienzo" ref={lienzo}>
        <svg
          viewBox={`0 0 ${ANCHO} ${ALTO}`} role="img" aria-label={`Ventas diarias de los últimos ${serie.length} días, caja y web ${DESCRIPCION[tipo]}, con el promedio de ${ventana} días`}
          data-activo={activo !== null ? '' : undefined} onPointerMove={alMover} onPointerLeave={() => setActivo(null)}
        >
          {[0, tope / 2, tope].map((m) => (
            <g key={m}>
              <line x1={MARGEN.izq} x2={ANCHO - MARGEN.der} y1={y(m)} y2={y(m)} className={m === 0 ? 'grafico-base' : 'grafico-eje'} />
              <text x={MARGEN.izq - 6 * esc} y={y(m) + 4.5 * esc} textAnchor="end" className="grafico-texto">{formatearCentavos(Math.round(m))}</text>
            </g>
          ))}
          {activo !== null && <rect x={MARGEN.izq + activo * paso} y={MARGEN.arriba} width={paso} height={UTIL.alto} className="grafico-banda" />}
          {tipo === 'barras' && serie.map((p, i) => {
            const x = MARGEN.izq + i * paso;
            const ancho = Math.max(1, paso - 1.2);
            return (
              <g key={p.fecha} className={`barra${i === activo ? ' activa' : ''}`}>
                <rect x={x + 0.6} width={ancho} y={y(p.caja)} height={y(0) - y(p.caja)} rx="1.5" fill="#4338ca" />
                {p.web > 0 && <rect x={x + 0.6} width={ancho} y={y(p.caja + p.web)} height={y(p.caja) - y(p.caja + p.web)} rx="1.5" fill="#0891b2" />}
              </g>
            );
          })}
          {tipo === 'area' && (
            <>
              <path d={rutaArea(topes.caja, topes.base)} className="area-caja" />
              <path d={rutaArea(topes.total, topes.caja)} className="area-web" />
            </>
          )}
          {tipo === 'lineas' && (
            <>
              <path d={rutaLinea(topes.caja)} className="linea-caja" />
              <path d={rutaLinea(topes.web)} className="linea-web" />
            </>
          )}
          <path d={rutaPromedio} className={tipo === 'lineas' ? 'grafico-promedio promedio-discontinuo' : 'grafico-promedio'} />
          {tipo === 'barras' && puntos.filter(({ i }) => i % 7 === 6 || i === serie.length - 1 || i === activo).map(({ i, m }) => (
            <circle key={i} cx={xCentro(i)} cy={y(m)} r={i === activo ? 3.4 : 2.2} className="grafico-punto" />
          ))}
          {tipo !== 'barras' && activo !== null && (
            <>
              {mediaDia !== null && mediaDia !== undefined && <circle cx={xCentro(activo)} cy={y(mediaDia)} r="3.4" className="grafico-punto" />}
              <circle cx={xCentro(activo)} cy={topes.caja[activo]!.y} r="3.4" className="marca-caja" />
              {(tipo === 'lineas' ? dia!.web > 0 : true) && <circle cx={xCentro(activo)} cy={(tipo === 'lineas' ? topes.web : topes.total)[activo]!.y} r="3.4" className="marca-web" />}
            </>
          )}
          {etiquetasX.map((i, k) => (
            <text key={i} y={ALTO - 8 * esc} className="grafico-texto" textAnchor={k === 0 ? 'start' : k === 1 ? 'middle' : 'end'}
              x={MARGEN.izq + (k === 0 ? 0 : k === 1 ? (i + 0.5) * paso : serie.length * paso)}>
              {fechaDelEje(serie[i]!.fecha)}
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
