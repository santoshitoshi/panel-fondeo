import { CATALOGO } from '../../core/agentes.ts';
import { ETIQUETA_ACCION, type RegistroActividad } from '../../core/actividad.ts';
import { formatearFechaLarga } from '../../core/formato.ts';

/** Cuántos registros se muestran: el almacén guarda más (`MAX_ACTIVIDAD`). */
const VISIBLES = 40;

/** El registro de actividad único de los agentes (D87): qué agente, qué hizo, cuándo y quién lo preparó y aprobó. */
export function ActividadAgentes({ registros }: { registros: readonly RegistroActividad[] }) {
  return (
    <section id="actividad" className="ag-seccion" aria-labelledby="ag-actividad-titulo">
      <div className="ag-seccion-cabeza"><h2 id="ag-actividad-titulo">Actividad</h2></div>
      {registros.length === 0
        ? <p className="vacio">Todavía no hay actividad. Usa «Simular ahora» en un agente para ver cómo queda el registro.</p>
        : (
          <ul className="ag-actividad">
            {registros.slice(0, VISIBLES).map((r) => (
              <li key={r.id} className="ag-registro">
                <div>
                  <strong>{CATALOGO[r.agente].nombre}</strong>
                  <span className="ag-accion" data-accion={r.accion}>{ETIQUETA_ACCION[r.accion]}</span>
                </div>
                <p>{r.detalle}</p>
                <small>
                  {formatearFechaLarga(r.fecha)} · Preparó: {r.preparadoPor?.usuario ?? '—'}{r.aprobadoPor !== null ? ` · Aprobó: ${r.aprobadoPor.usuario}` : ''}
                </small>
              </li>
            ))}
          </ul>
        )}
      {registros.length > VISIBLES && <p className="envio-nota">Se muestran los {VISIBLES} más recientes, de {registros.length}.</p>}
    </section>
  );
}
