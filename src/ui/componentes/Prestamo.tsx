import type { InformeCliente } from '../../core/informe.ts';
import { formatearCentavos, formatearFechaLarga, formatearPorcentaje } from '../../core/formato.ts';

export function Prestamo({ c }: { c: InformeCliente }) {
  const p = c.estadoPrestamo;
  const fraccion = p.totalAPagar > 0 ? Math.min(1, p.pagado / p.totalAPagar) : 0; // solo para dibujar la barra
  return (
    <section className="seccion">
      <h2>Préstamo</h2>
      <div className="progreso" role="img" aria-label={`${formatearPorcentaje(fraccion)} pagado del total`}>
        <div className="progreso-barra"><i style={{ width: `${fraccion * 100}%` }} /></div>
        <p className="progreso-leyenda">
          <span><strong>{formatearCentavos(p.pagado)}</strong> pagado ({formatearPorcentaje(fraccion)})</span>
          <span>Saldo <strong>{formatearCentavos(p.saldo)}</strong></span>
        </p>
      </div>
      <dl className="metricas">
        <div><dt>Otorgado</dt><dd>{formatearCentavos(p.montoOtorgado)} <small>el {formatearFechaLarga(p.fechaOtorgado)}</small></dd></div>
        <div><dt>Total a pagar</dt><dd>{formatearCentavos(p.totalAPagar)}</dd></div>
        <div><dt>Cuota semanal</dt><dd>{formatearCentavos(p.cuotaSemanal)}</dd></div>
        <div><dt>Pagado</dt><dd>{formatearCentavos(p.pagado)}</dd></div>
        <div><dt>Saldo</dt><dd className="saldo">{formatearCentavos(p.saldo)}</dd></div>
        <div><dt>{p.saldado ? 'Saldado el' : 'Fecha de saldo'}</dt><dd>{p.fechaSaldo ? formatearFechaLarga(p.fechaSaldo) : '—'}</dd></div>
        <div><dt>Cuotas pagadas</dt><dd>{p.cuotasPagadas} de {p.cuotasTotales}</dd></div>
        <div><dt>Cuotas atrasadas</dt><dd className={p.cuotasAtrasadas > 0 ? 'estado-riesgo' : undefined}>{p.cuotasAtrasadas}</dd></div>
        <div><dt>Próximo pago</dt><dd>{p.proximoPago ? formatearFechaLarga(p.proximoPago) : 'Sin cuotas pendientes'}</dd></div>
      </dl>
    </section>
  );
}
