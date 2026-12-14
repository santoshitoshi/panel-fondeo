import type { Alerta } from '../../core/alertas.ts';
import { etiquetaEstado, explicarAlerta } from '../../core/formato.ts';

export function Alertas({ alertas }: { alertas: Alerta[] }) {
  return (
    <section className="seccion">
      <h2>Alertas <small>{alertas.length}</small></h2>
      {alertas.length === 0 ? <p className="vacio">Sin alertas activas.</p> : (
        <ul className="lista-alertas">
          {alertas.map((a) => {
            const { titulo, detalle } = explicarAlerta(a);
            return (
              <li key={a.tipo}>
                <span className="alerta-titulo">{titulo} <span className={`chip estado-${a.severidad}`}>{etiquetaEstado(a.severidad)}</span></span>
                {detalle.map((linea) => <p key={linea}>{linea}</p>)}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
