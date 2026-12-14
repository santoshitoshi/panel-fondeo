import type { InformeCliente } from '../../core/informe.ts';
import { etiquetaEstado, formatearCentavos, formatearCobertura, formatearFechaLarga } from '../../core/formato.ts';

/** Estimación de ventas y de cobertura de cuota (D32). Se rotula como estimación: no es un dato. */
export function Estimaciones({ proyeccion }: { proyeccion: InformeCliente['proyeccion'] }) {
  return (
    <section className="seccion">
      <h2>Estimaciones</h2>
      {proyeccion === null ? (
        <p className="vacio">Faltan datos: se necesitan 4 semanas completas de ventas para estimar.</p>
      ) : (
        <>
          <dl className="metricas">
            <div>
              <dt>Ventas por semana (estimadas)</dt>
              <dd>{formatearCentavos(proyeccion.ventasSemanales.central)}
                <small>rango {formatearCentavos(proyeccion.ventasSemanales.bajo)} a {formatearCentavos(proyeccion.ventasSemanales.alto)}</small></dd>
            </div>
            <div>
              <dt>Próximas {proyeccion.semanasProyectadas} semanas (estimadas)</dt>
              <dd>{formatearCentavos(proyeccion.ventasSemanales.central * proyeccion.semanasProyectadas)}</dd>
            </div>
            <div>
              <dt>Cobertura de cuota estimada</dt>
              <dd>
                <span className={`estado-${proyeccion.estadoCentral}`}>{formatearCobertura(proyeccion.cobertura.central)}</span>
                <small>{etiquetaEstado(proyeccion.estadoCentral)}</small>
              </dd>
            </div>
            <div>
              <dt>Cobertura en la peor semana</dt>
              <dd>
                <span className={`estado-${proyeccion.estadoBajo}`}>{formatearCobertura(proyeccion.cobertura.bajo)}</span>
                <small>{etiquetaEstado(proyeccion.estadoBajo)} · mejor semana {formatearCobertura(proyeccion.cobertura.alto)}</small>
              </dd>
            </div>
          </dl>
          <p className="nota">
            Estimación, no una garantía: promedio de las últimas 4 semanas con más peso en las recientes (4-3-2-1); el rango es la peor y la
            mejor de las últimas 8 (hasta {formatearFechaLarga(proyeccion.historial[proyeccion.historial.length - 1]!.hasta)}). No considera
            tendencia, estacionalidad ni feriados.
          </p>
        </>
      )}
    </section>
  );
}
