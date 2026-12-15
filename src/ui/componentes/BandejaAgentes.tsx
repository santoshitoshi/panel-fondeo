'use client';

import { CATALOGO } from '../../core/agentes.ts';
import { ETIQUETA_PARTE } from '../../core/bandeja.ts';
import { ETIQUETA_CANAL } from '../../core/envios.ts';
import { formatearFechaLarga } from '../../core/formato.ts';
import { motivoSinPermiso } from '../../core/permisos.ts';
import type { FilaBandeja } from '../../core/resolucionBandeja.ts';

type Props = {
  filas: readonly FilaBandeja[];
  puedeAprobar: boolean;
  ocupado: boolean;
  onResolver: (filas: FilaBandeja[], decision: 'aprobar' | 'rechazar') => void;
};

/** La bandeja de aprobación única de los agentes (D87): un mensaje por cliente y día, de todos los agentes. */
export function BandejaAgentes({ filas, puedeAprobar, ocupado, onResolver }: Props) {
  const sinPermiso = puedeAprobar ? undefined : motivoSinPermiso('aprobar_envios');
  return (
    <section id="bandeja" className="ag-seccion" aria-labelledby="ag-bandeja-titulo">
      <div className="ag-seccion-cabeza">
        <h2 id="ag-bandeja-titulo">Bandeja de aprobación</h2>
        {filas.length > 1 && (
          <button type="button" className="boton boton-primario" disabled={ocupado || !puedeAprobar} title={sinPermiso} aria-describedby={puedeAprobar ? undefined : 'ag-sin-permiso'} onClick={() => onResolver([...filas], 'aprobar')}>
            Aprobar todos ({filas.length})
          </button>
        )}
      </div>
      {!puedeAprobar && <p id="ag-sin-permiso" className="envio-nota">{sinPermiso}</p>}
      {filas.length === 0
        ? <p className="vacio">No hay mensajes esperando aprobación. Lo que preparen los agentes aparece acá, un mensaje por cliente y día.</p>
        : (
          <ul className="ag-bandeja">
            {filas.map((f) => (
              <li key={f.clave} className="ag-fila">
                <div className="ag-fila-info">
                  <strong>{f.titulo}</strong>
                  <span className="ag-fila-partes">
                    {f.partes.map((p) => <span key={p} className="ag-parte">{ETIQUETA_PARTE[p]}</span>)}
                  </span>
                  <small>
                    {f.agentes.map((a) => CATALOGO[a].nombre).join(' + ')} · {f.clienteId === null ? 'Correo interno' : ETIQUETA_CANAL[f.canal]} · {formatearFechaLarga(f.fecha)}
                  </small>
                </div>
                <div className="ag-fila-botones">
                  <button type="button" className="boton" disabled={ocupado || !puedeAprobar} title={sinPermiso} onClick={() => onResolver([f], 'rechazar')}>Rechazar</button>
                  <button type="button" className="boton boton-primario" disabled={ocupado || !puedeAprobar} title={sinPermiso} onClick={() => onResolver([f], 'aprobar')}>Aprobar</button>
                </div>
              </li>
            ))}
          </ul>
        )}
    </section>
  );
}
