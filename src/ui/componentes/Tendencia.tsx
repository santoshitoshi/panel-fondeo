import { formatearVariacion } from '../../core/formato.ts';
import { puntosTendencia, rutaArea, rutaLinea } from '../../core/grafico.ts';
import { Trazos } from './Casilla.tsx';

const ANCHO = 120;
const ALTO = 28;
const BORDE = 3; // aire para que el trazo y el punto final no se corten

/** Mini línea de tendencia (sin ejes ni textos): decorativa, el dato exacto ya está en el valor de la tarjeta. */
export function Tendencia({ valores }: { valores: readonly number[] }) {
  const puntos = puntosTendencia(valores, ANCHO - 2 * BORDE, ALTO - 2 * BORDE).map((p) => ({ x: p.x + BORDE, y: p.y + BORDE }));
  const ultimo = puntos[puntos.length - 1];
  if (ultimo === undefined) return null;
  const base = puntos.map((p) => ({ x: p.x, y: ALTO }));
  return (
    <svg className="tendencia" viewBox={`0 0 ${ANCHO} ${ALTO}`} aria-hidden="true" preserveAspectRatio="none">
      <path d={rutaArea(puntos, base)} className="tendencia-area" />
      <path d={rutaLinea(puntos)} className="tendencia-linea" vectorEffect="non-scaling-stroke" />
      <circle cx={ultimo.x} cy={ultimo.y} r="2.6" className="tendencia-punto" />
    </svg>
  );
}

/** "↑ +25% vs mes anterior". Neutro a propósito: subir o bajar no es bueno o malo por sí solo, y verde/ámbar/rojo son de los estados. */
export function VariacionMes({ variacion }: { variacion: number | null }) {
  if (variacion === null) return <span className="variacion-mes">Sin base del mes anterior</span>;
  const flecha = variacion > 0 ? <path d="M12 19V5M6 11l6-6 6 6" /> : variacion < 0 ? <path d="M12 5v14M6 13l6 6 6-6" /> : <path d="M5 12h14" />;
  const sentido = variacion > 0 ? 'subió' : variacion < 0 ? 'bajó' : 'igual que';
  return (
    <span className="variacion-mes" title={`${sentido} el mes anterior, al mismo día`}>
      <Trazos>{flecha}</Trazos>
      <strong>{formatearVariacion(variacion)}</strong> vs mes anterior
    </span>
  );
}
