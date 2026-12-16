import type { InformeCliente } from '../../core/informe.ts';
import { posicionEnRango } from '../../core/proyeccion.ts';
import { etiquetaEstado, formatearCentavos, formatearCobertura, formatearFechaLarga } from '../../core/formato.ts';
import { Casilla, Trazos } from './Casilla.tsx';

const ICONOS = {
  ventas: <Trazos><path d="M5 20V11M12 20V5M19 20v-6" /></Trazos>,
  proximas: <Trazos><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M4 10h16M9 3v4M15 3v4" /></Trazos>,
  cobertura: <Trazos><path d="M12 3l8 3v6c0 4.5-3.2 7.8-8 9-4.8-1.2-8-4.5-8-9V6z" /></Trazos>,
  peor: <Trazos><path d="M3 7l6 6 4-4 8 8M21 11v6h-6" /></Trazos>,
  info: <Trazos><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></Trazos>,
};

type Proyeccion = NonNullable<InformeCliente['proyeccion']>;

const ChipEstado = ({ estado }: { estado: Proyeccion['estadoCentral'] }) => (
  <span className={`chip-severidad severidad-${estado}`}>{etiquetaEstado(estado)}</span>
);

/** Mini barra del rango de ventas semanales: la peor semana a la izquierda, la mejor a la derecha y la estimada donde cae. */
function BarraRango({ p }: { p: Proyeccion }) {
  const { bajo, central, alto } = p.ventasSemanales;
  return (
    <div className="rango">
      <div className="rango-barra" role="img" aria-label={`Peor semana ${formatearCentavos(bajo)}, estimada ${formatearCentavos(central)}, mejor semana ${formatearCentavos(alto)}`}>
        <i className="rango-marca rango-peor" style={{ left: '0%' }} />
        <i className="rango-marca rango-estimada" style={{ left: `${posicionEnRango(bajo, central, alto) * 100}%` }} />
        <i className="rango-marca rango-mejor" style={{ left: '100%' }} />
      </div>
      <div className="rango-datos">
        <span><small>Peor semana</small><strong>{formatearCentavos(bajo)}</strong></span>
        <span className="rango-centro"><small>Estimada</small><strong>{formatearCentavos(central)}</strong></span>
        <span className="rango-der"><small>Mejor semana</small><strong>{formatearCentavos(alto)}</strong></span>
      </div>
    </div>
  );
}

/** Estimación de ventas y de cobertura de cuota (D32). Se rotula como estimación: no es un dato. */
export function Estimaciones({ proyeccion }: { proyeccion: InformeCliente['proyeccion'] }) {
  return (
    <section className="seccion">
      <h2>Estimaciones</h2>
      {proyeccion === null ? (
        <p className="vacio">Faltan datos: se necesitan 4 semanas completas de ventas para estimar.</p>
      ) : (
        <>
          <dl className="casillas-prestamo casillas-estimacion">
            <Casilla icono={ICONOS.ventas} tono="indigo" etiqueta="Ventas por semana (estimadas)">{formatearCentavos(proyeccion.ventasSemanales.central)}</Casilla>
            <Casilla icono={ICONOS.proximas} tono="azul" etiqueta={`Próximas ${proyeccion.semanasProyectadas} semanas (estimadas)`}>
              {formatearCentavos(proyeccion.ventasSemanales.central * proyeccion.semanasProyectadas)}
            </Casilla>
            <Casilla icono={ICONOS.cobertura} tono="violeta" etiqueta="Cobertura de cuota estimada">
              <span className="valor-chip">{formatearCobertura(proyeccion.cobertura.central)}<ChipEstado estado={proyeccion.estadoCentral} /></span>
            </Casilla>
            <Casilla icono={ICONOS.peor} tono="pizarra" etiqueta="Cobertura en la peor semana">
              <span className="valor-chip">{formatearCobertura(proyeccion.cobertura.bajo)}<ChipEstado estado={proyeccion.estadoBajo} /></span>
              <small>Mejor semana {formatearCobertura(proyeccion.cobertura.alto)}</small>
            </Casilla>
          </dl>
          <BarraRango p={proyeccion} />
          <p className="caja-info">
            <span className="caja-info-icono">{ICONOS.info}</span>
            <span>
              <strong>Estimación, no una garantía.</strong> Promedio de las últimas 4 semanas con más peso en las recientes (4-3-2-1); el rango es la peor y la
              mejor de las últimas 8 (hasta {formatearFechaLarga(proyeccion.historial[proyeccion.historial.length - 1]!.hasta)}). No considera
              tendencia, estacionalidad ni feriados.
            </span>
          </p>
        </>
      )}
    </section>
  );
}
