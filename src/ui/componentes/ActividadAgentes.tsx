import { CATALOGO } from '../../core/agentes.ts';
import { ETIQUETA_ACCION, type RegistroActividad } from '../../core/actividad.ts';
import { formatearFechaLarga } from '../../core/formato.ts';
import { nombreDe } from '../../core/nombresDemo.ts';
import { IconoAgente } from './IconoAgente.tsx';
import { IconoReloj } from './IconosEnvio.tsx';
import { VacioAgentes } from './VacioAgentes.tsx';

/** Cuántos registros se muestran: el almacén guarda más (`MAX_ACTIVIDAD`). */
const VISIBLES = 40;

/** Lo que nunca sale a un cliente ni al prestamista: la tarea del analista y su resumen diario. */
const esInterno = (r: RegistroActividad): boolean => r.accion === 'tarea_analista' || r.agente === 'resumen_diario';

/** El registro de actividad único de los agentes (D87), como línea de tiempo: qué agente, qué hizo, cuándo y quién lo preparó y aprobó. */
export function ActividadAgentes({ registros }: { registros: readonly RegistroActividad[] }) {
  return (
    <>
      {registros.length === 0
        ? <VacioAgentes icono={<IconoReloj />} titulo="Todavía no hay actividad">Usa «Simular ahora» en un agente para ver cómo queda el registro.</VacioAgentes>
        : (
          <ol className="ag-linea">
            {registros.slice(0, VISIBLES).map((r) => (
              <li key={r.id} className="ag-registro">
                <span className="ag-medalla" data-agente={r.agente} aria-hidden="true"><IconoAgente agente={r.agente} /></span>
                <div>
                  <div className="ag-registro-titulo">
                    <strong>{CATALOGO[r.agente].nombre}</strong>
                    <span className="ag-accion" data-accion={r.accion}>{ETIQUETA_ACCION[r.accion]}</span>
                    {esInterno(r) && <span className="ag-interno-chip">Interno</span>}
                  </div>
                  <p>{r.detalle}</p>
                  <small>
                    {formatearFechaLarga(r.fecha)} · Preparó: {r.preparadoPor == null ? '—' : nombreDe(r.preparadoPor.usuario)}{esInterno(r) ? '' : ` · Aprobó: ${r.aprobadoPor == null ? '—' : nombreDe(r.aprobadoPor.usuario)}`}
                  </small>
                </div>
              </li>
            ))}
          </ol>
        )}
      {registros.length > VISIBLES && <p className="ag-permiso">Se muestran los {VISIBLES} más recientes, de {registros.length}.</p>}
    </>
  );
}
