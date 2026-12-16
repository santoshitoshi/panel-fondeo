import type { Proyeccion, ProyeccionHorizonte } from '../../core/proyeccion.ts';
import { rutaArea, rutaLinea, maximoDelEje, type Punto } from '../../core/grafico.ts';
import { CifraTarjeta, ICONO_PROYECCION, TarjetaPanel } from './PiezasAnalisis.tsx';
import { etiquetaEstado, formatearCentavos, formatearCobertura, formatearFechaLarga } from '../../core/formato.ts';

const ANCHO = 460;
const ALTO = 220;
const M = { izq: 66, der: 8, arriba: 12, abajo: 28 };

const dolares = (centavos: number): string => formatearCentavos(Math.round(centavos / 100) * 100).slice(0, -3);

/** Banda de incertidumbre que se abre con el horizonte, línea central y cuotas a cubrir. Todo viene de `proyectarHorizonte`. */
function Grafico({ h }: { h: ProyeccionHorizonte }) {
  const maximo = maximoDelEje(Math.max(h.ventas.alto, h.obligacion));
  const ancho = ANCHO - M.izq - M.der;
  const alto = ALTO - M.arriba - M.abajo;
  const x = (dia: number) => M.izq + (dia / h.dias) * ancho;
  const y = (monto: number) => M.arriba + alto - (monto / maximo) * alto;
  const linea = (campo: 'central' | 'bajo' | 'alto' | 'obligacion'): Punto[] => h.puntos.map((p) => ({ x: x(p.dia), y: y(p[campo]) }));
  const resumen = `Ventas acumuladas estimadas a ${h.dias} días: ${formatearCentavos(h.ventas.central)}, entre ${formatearCentavos(h.ventas.bajo)} y ${formatearCentavos(h.ventas.alto)}. Cuotas a cubrir: ${formatearCentavos(h.obligacion)}.`;
  return (
    <figure className="ia-grafico">
      <svg viewBox={`0 0 ${ANCHO} ${ALTO}`} role="img" aria-label={resumen}>
        {[0, 0.5, 1].map((f) => (
          <g key={f}>
            <line className="ia-eje" x1={M.izq} x2={ANCHO - M.der} y1={y(maximo * f)} y2={y(maximo * f)} />
            <text className="ia-texto" x={M.izq - 8} y={y(maximo * f) + 4} textAnchor="end">{dolares(maximo * f)}</text>
          </g>
        ))}
        <path className="ia-banda" d={rutaArea(linea('alto'), linea('bajo'))} />
        <path className="ia-cuotas" d={rutaLinea(linea('obligacion'))} />
        <path className="ia-central" d={rutaLinea(linea('central'))} />
        <text className="ia-texto" x={M.izq} y={ALTO - 8}>Hoy</text>
        <text className="ia-texto" x={ANCHO - M.der} y={ALTO - 8} textAnchor="end">{formatearFechaLarga(h.hasta)}</text>
      </svg>
      <figcaption className="ia-leyenda">
        <span><i className="ia-sw ia-sw-central" />Ventas estimadas</span>
        <span><i className="ia-sw ia-sw-banda" />Peor a mejor semana</span>
        <span><i className="ia-sw ia-sw-cuotas" />Cuotas a cubrir</span>
      </figcaption>
    </figure>
  );
}

export function ProyeccionVista({ proyeccion, horizonte }: { proyeccion: Proyeccion | null; horizonte: ProyeccionHorizonte | null }) {
  if (proyeccion === null || horizonte === null) {
    return <p className="vacio">Faltan datos: se necesitan 4 semanas completas de ventas para estimar.</p>;
  }
  const h = horizonte;
  return (
    <div className="proyeccion">
      <dl className="cifras-tarjetas">
        <CifraTarjeta icono={ICONO_PROYECCION.ventas} etiqueta="Ventas proyectadas" pie={`Entre ${formatearCentavos(h.ventas.bajo)} y ${formatearCentavos(h.ventas.alto)}`}>
          {formatearCentavos(h.ventas.central)}
        </CifraTarjeta>
        <CifraTarjeta icono={ICONO_PROYECCION.cobertura} etiqueta="Cobertura proyectada" pie={h.cobertura === null ? undefined : `Peor semana ${formatearCobertura(h.cobertura.bajo)}`}>
          {h.cobertura === null ? 'Sin cuotas por cubrir' : (
            <span className="valor-chip">{formatearCobertura(h.cobertura.central)}<span className={`chip-severidad severidad-${h.estadoCentral}`}>{etiquetaEstado(h.estadoCentral!)}</span></span>
          )}
        </CifraTarjeta>
        <CifraTarjeta icono={ICONO_PROYECCION.fecha} etiqueta="Fecha estimada de saldo" pie={h.saldado ? undefined : h.saldaEnHorizonte ? 'Dentro de este horizonte' : 'Después de este horizonte'}>
          {h.saldado ? 'Saldado' : h.fechaSaldo === null ? 'Sin dato' : formatearFechaLarga(h.fechaSaldo)}
        </CifraTarjeta>
      </dl>
      <TarjetaPanel titulo="Ventas acumuladas estimadas" icono={ICONO_PROYECCION.ventas}><Grafico h={h} /></TarjetaPanel>
      <p className="caja-info" role="note">
        <span><strong>Es una estimación, no una garantía.</strong> {proyeccion.temporada ? ` ${proyeccion.temporada.nota}. Repite el ritmo de las últimas semanas, ajustado a la temporada: no considera tendencia ni feriados. ` : ' Repite el ritmo de las últimas semanas: no considera tendencia, estacionalidad ni feriados. '}
          Cuanto más lejos, más se abre la banda, porque la peor y la mejor semana pesan más.</span>
      </p>
    </div>
  );
}
