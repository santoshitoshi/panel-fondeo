import type { InformeCliente } from '../../core/informe.ts';
import { formatearCentavos, formatearPorcentaje } from '../../core/formato.ts';

const MEDIOS = [
  { clave: 'efectivo', etiqueta: 'Efectivo' },
  { clave: 'tarjeta', etiqueta: 'Tarjeta' },
  { clave: 'online', etiqueta: 'Online' },
] as const;

export function MediosYProducto({ c }: { c: InformeCliente }) {
  return (
    <div className="dos-columnas">
      <section className="seccion">
        <h2>Medios de pago <small>90 días</small></h2>
        {c.mezclaMedios === null ? <p className="vacio">Sin ventas.</p> : (
          <ul className="mezcla">
            {MEDIOS.map(({ clave, etiqueta }) => (
              <li key={clave}>
                <span>{etiqueta}</span>
                <span className="barra-mezcla" aria-hidden="true"><i style={{ width: `${c.mezclaMedios![clave] * 100}%` }} /></span>
                <span>{formatearPorcentaje(c.mezclaMedios![clave])}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="seccion">
        <h2>Producto más vendido <small>90 días</small></h2>
        {c.productoTop === null ? <p className="vacio">Sin ventas.</p> : (
          <p className="destacado">
            {c.productoTop.producto}
            <small>{formatearPorcentaje(c.productoTop.participacion)} de las ventas · {formatearCentavos(c.productoTop.monto)}</small>
          </p>
        )}
      </section>
    </div>
  );
}
