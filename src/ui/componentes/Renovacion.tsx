import type { InformeCliente } from '../../core/informe.ts';
import { etiquetaTipoAlerta, formatearCentavos, formatearFechaLarga, formatearPorcentaje } from '../../core/formato.ts';

/** Elegibilidad para volver a aplicar y candidato a renovar (D31). */
export function Renovacion({ renovacion: r }: { renovacion: InformeCliente['renovacion'] }) {
  if (r.fechaElegible === null) {
    return <section className="seccion"><h2>Renovación</h2><p className="vacio">Sin préstamo: no hay nada que renovar.</p></section>;
  }
  const veredicto = r.candidato
    ? { clase: 'estado-ok', texto: 'Candidato a renovar', detalle: 'Puede volver a aplicar y no tiene alertas: conviene llamarlo para ofrecerle un préstamo.' }
    : r.yaElegible
      ? { clase: 'estado-atencion', texto: 'Puede aplicar, no recomendado', detalle: `Tiene alertas activas: ${r.motivos.map(etiquetaTipoAlerta).join(', ')}.` }
      : { clase: '', texto: 'Todavía no puede volver a aplicar', detalle: `Cruza el ${r.umbralPct}% pagado el ${formatearFechaLarga(r.fechaElegible)}.` };
  return (
    <section className="seccion">
      <h2>Renovación</h2>
      <p className="destacado"><span className={veredicto.clase}>{veredicto.texto}</span><small>{veredicto.detalle}</small></p>
      <dl className="metricas">
        <div><dt>Pagado del total</dt><dd>{formatearPorcentaje(r.fraccionPagada)}<small>umbral {r.umbralPct}% = {formatearCentavos(r.montoUmbral)}</small></dd></div>
        <div><dt>{r.yaElegible ? 'Puede aplicar desde' : 'Podrá aplicar desde'}</dt><dd>{formatearFechaLarga(r.fechaElegible)}</dd></div>
      </dl>
    </section>
  );
}
