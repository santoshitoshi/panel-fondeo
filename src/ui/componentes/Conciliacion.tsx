import { hayDiferencia, semanaMarcada, type Comparacion } from '../../core/conciliacion.ts';
import type { InformeCliente } from '../../core/informe.ts';
import { formatearCentavos, formatearFechaLarga, formatearPorcentaje } from '../../core/formato.ts';

function Celda({ c }: { c: Comparacion }) {
  const faltante = c.marcada && c.faltante !== null ? ` (faltó ${formatearPorcentaje(c.faltante)})` : '';
  return (
    <td className={`num${c.marcada ? ' estado-riesgo' : ''}`}>
      {formatearCentavos(c.depositado)}{hayDiferencia(c) && <> <small>de {formatearCentavos(c.esperado)}{faltante}</small></>}
    </td>
  );
}

/** Ventas vs. depósitos de las últimas semanas cerradas (D6, D8). Lo no vencido va aparte como pendiente. */
export function Conciliacion({ conciliacion }: { conciliacion: InformeCliente['conciliacion'] }) {
  const { semanas, pendiente } = conciliacion;
  return (
    <section className="seccion">
      <h2>Conciliación <small>depositado de lo esperado, últimas {semanas.length} semanas cerradas</small></h2>
      {semanas.length === 0 ? <p className="vacio">Todavía no hay semanas cerradas.</p> : (
        <div className="tabla-scroll">
          <table className="tabla">
            <thead><tr><th>Semana del</th><th className="num">Efectivo</th><th className="num">Tarjetas</th><th className="num">Total</th><th>Estado</th></tr></thead>
            <tbody>
              {semanas.map((s) => (
                <tr key={s.lunes}><td>{formatearFechaLarga(s.lunes)}</td><Celda c={s.efectivo} /><Celda c={s.tarjetas} /><Celda c={s.total} /><td>{semanaMarcada(s) ? <span className="pastilla pastilla-riesgo">Con diferencia</span> : <span className="pastilla pastilla-ok">Conciliada</span>}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="nota">
        Pendiente de depositar, todavía sin vencer (no es una diferencia): efectivo {formatearCentavos(pendiente.efectivo)}, tarjetas {formatearCentavos(pendiente.tarjetas)}.
        En rojo, faltante de más de 5%. Diferencias menores a $1.00 se consideran iguales (redondeo de comisión).
      </p>
    </section>
  );
}
