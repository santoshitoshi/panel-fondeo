import type { ReactNode } from 'react';
import type { InformeCliente } from '../../core/informe.ts';
import { estadoCuotas, etiquetaEstado, formatearCentavos, formatearFechaLarga, formatearPorcentaje, textoCuotas } from '../../core/formato.ts';

const Trazos = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">{children}</svg>
);
const ICONOS = {
  otorgado: <Trazos><rect x="3" y="7" width="18" height="10" rx="2" /><circle cx="12" cy="12" r="2.2" /></Trazos>,
  total: <Trazos><path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z" /><path d="M9 8h6M9 12h6" /></Trazos>,
  cuota: <Trazos><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M4 10h16M9 3v4M15 3v4" /></Trazos>,
  pagado: <Trazos><circle cx="12" cy="12" r="9" /><path d="M8 12.5l3 3 5-6" /></Trazos>,
  saldo: <Trazos><path d="M12 3v18M16.5 7.5C15.5 6.4 14 6 12 6c-2.5 0-4 1.2-4 3s1.5 2.6 4 3 4 1.2 4 3-1.5 3-4 3c-2 0-3.6-.5-4.7-1.7" /></Trazos>,
  proximo: <Trazos><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></Trazos>,
  fecha: <Trazos><path d="M5 21V4M5 4h11l-2 4 2 4H5" /></Trazos>,
};

function Casilla({ icono, etiqueta, grande, children }: { icono: keyof typeof ICONOS; etiqueta: string; grande?: boolean; children: ReactNode }) {
  return (
    <div className={grande ? 'casilla-prestamo casilla-grande' : 'casilla-prestamo'}>
      <span className="casilla-icono">{ICONOS[icono]}</span>
      <dt>{etiqueta}</dt>
      <dd>{children}</dd>
    </div>
  );
}

export function Prestamo({ c }: { c: InformeCliente }) {
  const p = c.estadoPrestamo;
  const fraccion = p.totalAPagar > 0 ? Math.min(1, p.pagado / p.totalAPagar) : 0; // solo para dibujar la barra
  const cuotas = estadoCuotas(p.cuotasAtrasadas);
  return (
    <section className="seccion">
      <h2 className="cabeza-prestamo">
        Préstamo
        <span className={`chip-severidad severidad-${cuotas.estado}`}>
          {cuotas.texto}<span className="solo-lectores"> ({etiquetaEstado(cuotas.estado)})</span>
        </span>
      </h2>
      <div className="progreso" role="img" aria-label={`${formatearPorcentaje(fraccion)} pagado del total, ${textoCuotas(p.cuotasPagadas, p.cuotasTotales)}`}>
        <div className="progreso-barra"><i style={{ width: `${fraccion * 100}%` }} /></div>
        <p className="progreso-leyenda">
          <span><strong>{textoCuotas(p.cuotasPagadas, p.cuotasTotales)}</strong></span>
          <span><strong>{formatearCentavos(p.pagado)}</strong> pagado ({formatearPorcentaje(fraccion)})</span>
        </p>
      </div>
      <dl className="casillas-prestamo destacadas">
        <Casilla icono="saldo" etiqueta="Saldo" grande>{formatearCentavos(p.saldo)}</Casilla>
        <Casilla icono="proximo" etiqueta="Próximo pago" grande>{p.proximoPago ? formatearFechaLarga(p.proximoPago) : 'Sin cuotas pendientes'}</Casilla>
      </dl>
      <dl className="casillas-prestamo">
        <Casilla icono="otorgado" etiqueta="Otorgado">{formatearCentavos(p.montoOtorgado)}<small>el {formatearFechaLarga(p.fechaOtorgado)}</small></Casilla>
        <Casilla icono="total" etiqueta="Total a pagar">{formatearCentavos(p.totalAPagar)}</Casilla>
        <Casilla icono="cuota" etiqueta="Cuota semanal">{formatearCentavos(p.cuotaSemanal)}</Casilla>
        <Casilla icono="pagado" etiqueta="Pagado">{formatearCentavos(p.pagado)}</Casilla>
        <Casilla icono="fecha" etiqueta={p.saldado ? 'Saldado el' : 'Fecha de saldo'}>{p.fechaSaldo ? formatearFechaLarga(p.fechaSaldo) : '—'}</Casilla>
      </dl>
    </section>
  );
}
