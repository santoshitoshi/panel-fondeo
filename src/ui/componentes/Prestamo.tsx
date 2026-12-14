import type { InformeCliente } from '../../core/informe.ts';
import { formatearCentavos, formatearFechaLarga } from '../../core/formato.ts';

export function Prestamo({ c }: { c: InformeCliente }) {
  const p = c.estadoPrestamo;
  return (
    <section className="seccion">
      <h2>Préstamo</h2>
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
