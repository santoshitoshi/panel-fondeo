import { hayDiferencia, semanaMarcada, usaCripto, type Comparacion } from '../../core/conciliacion.ts';
import type { InformeCliente } from '../../core/informe.ts';
import { formatearCentavos, formatearFechaLarga, formatearPorcentaje, notaConciliacion } from '../../core/formato.ts';

function Celda({ c, etiqueta, verbo = 'depositado' }: { c: Comparacion; etiqueta: string; verbo?: string }) {
  const faltante = c.marcada && c.faltante !== null ? ` (faltó ${formatearPorcentaje(c.faltante)})` : '';
  return (
    <td className={`num${c.marcada ? ' estado-riesgo' : ''}`} data-etiqueta={etiqueta}>
      {verbo === 'recibido' && c.esperado === 0 && c.depositado === 0 ? '—' : formatearCentavos(c.depositado)}{hayDiferencia(c) && <> <small>de {formatearCentavos(c.esperado)}{faltante}</small></>}
    </td>
  );
}

/** Ventas vs. depósitos de las últimas semanas cerradas (D6, D8). Lo no vencido va aparte como pendiente. */
export function Conciliacion({ conciliacion }: { conciliacion: InformeCliente['conciliacion'] }) {
  const { semanas, pendiente } = conciliacion;
  const cripto = usaCripto(conciliacion);
  return (
    <section className="seccion">
      <h2>Conciliación <small>depositado de lo esperado, últimas {semanas.length} semanas cerradas</small></h2>
      {semanas.length === 0 ? <p className="vacio">Todavía no hay semanas cerradas.</p> : (
        <div className="tabla-scroll mv-conciliacion">
          <table className="tabla">
            <thead><tr><th>Semana del</th><th className="num">Efectivo</th><th className="num">Tarjetas</th>{cripto && <th className="num">Cripto</th>}<th className="num">Total</th><th>Estado</th></tr></thead>
            <tbody>
              {semanas.map((s) => (
                <tr key={s.lunes}><td data-etiqueta="Semana del">{formatearFechaLarga(s.lunes)}</td><Celda c={s.efectivo} etiqueta="Efectivo" /><Celda c={s.tarjetas} etiqueta="Tarjetas" />{cripto && <Celda c={s.cripto} etiqueta="Cripto" verbo="recibido" />}<Celda c={s.total} etiqueta="Total" /><td data-etiqueta="Estado">{semanaMarcada(s) ? <span className="pastilla pastilla-riesgo">Con diferencia</span> : <span className="pastilla pastilla-ok">Conciliada</span>}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="nota">{notaConciliacion(pendiente, cripto)}</p>
    </section>
  );
}
