// Gráfico de ventas diarias por canal (barras apiladas), en SVG propio (D24). Componente de servidor: sin estado ni JS en el navegador.

import type { PuntoDiario } from '../../core/metricas.ts';
import { formatearCentavos, formatearFechaLarga } from '../../core/formato.ts';

const ANCHO = 720;
const ALTO = 200;
const MARGEN = { izq: 64, der: 8, arriba: 8, abajo: 22 };

/** Un máximo "redondo" para el eje: 1, 2, 2.5 o 5 por una potencia de 10, en centavos. */
function maximoDelEje(maximo: number): number {
  if (maximo <= 0) return 100;
  const potencia = 10 ** Math.floor(Math.log10(maximo));
  const paso = [1, 2, 2.5, 5, 10].find((m) => m * potencia >= maximo)!;
  return Math.round(paso * potencia);
}

export function GraficoVentas({ serie }: { serie: PuntoDiario[] }) {
  const tope = maximoDelEje(Math.max(0, ...serie.map((p) => p.caja + p.web)));
  const util = { ancho: ANCHO - MARGEN.izq - MARGEN.der, alto: ALTO - MARGEN.arriba - MARGEN.abajo };
  const paso = util.ancho / serie.length;
  const y = (valor: number) => MARGEN.arriba + util.alto * (1 - valor / tope);
  const marcas = [0, tope / 2, tope];
  const etiquetasX = [0, Math.floor(serie.length / 2), serie.length - 1];

  return (
    <figure className="grafico">
      <svg viewBox={`0 0 ${ANCHO} ${ALTO}`} role="img" aria-label="Ventas diarias de los últimos 90 días, caja y web">
        {marcas.map((m) => (
          <g key={m}>
            <line x1={MARGEN.izq} x2={ANCHO - MARGEN.der} y1={y(m)} y2={y(m)} className="grafico-eje" />
            <text x={MARGEN.izq - 6} y={y(m) + 4} textAnchor="end" className="grafico-texto">{formatearCentavos(Math.round(m))}</text>
          </g>
        ))}
        {serie.map((p, i) => {
          const x = MARGEN.izq + i * paso;
          const total = p.caja + p.web;
          return (
            <g key={p.fecha}>
              <title>{`${formatearFechaLarga(p.fecha)}: ${formatearCentavos(total)} (caja ${formatearCentavos(p.caja)}, web ${formatearCentavos(p.web)})`}</title>
              <rect x={x + 0.5} width={Math.max(1, paso - 1)} y={y(p.caja)} height={y(0) - y(p.caja)} className="grafico-caja" />
              <rect x={x + 0.5} width={Math.max(1, paso - 1)} y={y(total)} height={y(p.caja) - y(total)} className="grafico-web" />
            </g>
          );
        })}
        {etiquetasX.map((i, k) => (
          <text
            key={i} y={ALTO - 6} className="grafico-texto"
            x={MARGEN.izq + i * paso + (k === 0 ? 0 : k === 1 ? paso / 2 : paso)} textAnchor={k === 0 ? 'start' : k === 1 ? 'middle' : 'end'}
          >
            {formatearFechaLarga(serie[i]!.fecha)}
          </text>
        ))}
      </svg>
      <figcaption className="leyenda">
        <span><i className="muestra muestra-caja" /> Caja</span>
        <span><i className="muestra muestra-web" /> Web</span>
      </figcaption>
    </figure>
  );
}
