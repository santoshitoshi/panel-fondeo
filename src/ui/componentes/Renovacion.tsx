import type { InformeCliente } from '../../core/informe.ts';
import { etiquetaTipoAlerta, formatearCentavos, formatearFechaLarga, formatearPorcentaje } from '../../core/formato.ts';
import { IconoOk } from './Alertas.tsx';

const Reloj = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
);
const Aviso = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 4l9 16H3z" /><path d="M12 10v4M12 17h.01" /></svg>
);

/** Elegibilidad para volver a aplicar y candidato a renovar (D31). */
export function Renovacion({ renovacion: r }: { renovacion: InformeCliente['renovacion'] }) {
  if (r.fechaElegible === null) {
    return <section className="seccion tarjeta-estado fondo-neutro"><h2>Renovación</h2><p className="vacio">Sin préstamo: no hay nada que renovar.</p></section>;
  }
  const veredicto = r.candidato
    ? { tono: 'ok', icono: <IconoOk />, texto: 'Candidato a renovar', detalle: 'Puede volver a aplicar y no tiene alertas: conviene llamarlo para ofrecerle un préstamo.', motivos: [] }
    : r.yaElegible
      ? { tono: 'atencion', icono: <Aviso />, texto: 'Puede aplicar, no recomendado', detalle: 'Tiene alertas activas.', motivos: r.motivos.map(etiquetaTipoAlerta) }
      : { tono: 'neutro', icono: <Reloj />, texto: 'Todavía no puede volver a aplicar', detalle: `Cruza el ${r.umbralPct}% pagado el ${formatearFechaLarga(r.fechaElegible)}.`, motivos: [] };
  return (
    <section className={`seccion tarjeta-estado fondo-${veredicto.tono}`}>
      <h2>Renovación</h2>
      <p className="alerta-cabeza">
        <span className={`icono-estado estado-${veredicto.tono}`}>{veredicto.icono}</span>
        <span className="alerta-titulo">{veredicto.texto}</span>
      </p>
      <p className="alerta-detalle">{veredicto.detalle}</p>
      <div className="progreso-umbral" role="img" aria-label={`${formatearPorcentaje(r.fraccionPagada)} pagado; umbral ${r.umbralPct}%`}>
        <div className="progreso-barra"><i style={{ width: `${r.fraccionPagada * 100}%` }} /></div>
        <span className="marca-umbral" style={{ left: `${r.umbralPct}%` }}><b>{r.umbralPct}%</b></span>
      </div>
      <dl className="casillas">
        <div className="kb-casilla kb-turquesa"><dt>Pagado</dt><dd>{formatearPorcentaje(r.fraccionPagada)}<small>umbral {formatearCentavos(r.montoUmbral)}</small></dd></div>
        <div className="kb-casilla kb-azul"><dt>{r.yaElegible ? 'Puede aplicar desde' : 'Podrá aplicar desde'}</dt><dd>{formatearFechaLarga(r.fechaElegible)}</dd></div>
        {veredicto.motivos.length > 0 && (
          <div className="casilla-ancha"><dt>Motivo</dt><dd className="chips">{veredicto.motivos.map((m) => <span key={m} className={`chip-severidad severidad-${veredicto.tono}`}>{m}</span>)}</dd></div>
        )}
      </dl>
    </section>
  );
}
