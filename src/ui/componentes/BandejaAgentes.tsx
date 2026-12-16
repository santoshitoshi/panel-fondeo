'use client';

import { CATALOGO, type AgenteId, type ConfigCobranza } from '../../core/agentes.ts';
import type { RegistroActividad } from '../../core/actividad.ts';
import { ETIQUETA_PARTE } from '../../core/bandeja.ts';
import { ETIQUETA_CANAL } from '../../core/envios.ts';
import { formatearFechaLarga } from '../../core/formato.ts';
import { motivoSinPermiso } from '../../core/permisos.ts';
import type { FilaBandeja } from '../../core/resolucionBandeja.ts';
import { IconoAgente } from './IconoAgente.tsx';
import { IconoBuzon, IconoCanal, IconoCandado } from './IconosEnvio.tsx';
import { MensajeDeBandeja } from './MensajeDeBandeja.tsx';
import { VacioAgentes } from './VacioAgentes.tsx';

type Props = {
  filas: readonly FilaBandeja[];
  /** Los avisos al analista de la fecha que se ve: informativos, no se aprueban ni le llegan al cliente. */
  internos: readonly RegistroActividad[];
  nombres: Readonly<Record<string, string>>;
  configCobranza: ConfigCobranza;
  puedeAprobar: boolean;
  ocupado: boolean;
  onResolver: (filas: FilaBandeja[], decision: 'aprobar' | 'rechazar') => void;
};

/** El agente que da el ícono y el tono de una fila: si lleva cobranza, ese (es lo que pide más atención al revisar). */
const principal = (agentes: readonly AgenteId[]): AgenteId => (agentes.includes('cobranza') ? 'cobranza' : agentes[0]!);

/** La bandeja de aprobación única de los agentes (D87): un mensaje por cliente y día, de todos los agentes. */
export function BandejaAgentes({ filas, internos, nombres, configCobranza, puedeAprobar, ocupado, onResolver }: Props) {
  const sinPermiso = puedeAprobar ? undefined : motivoSinPermiso('aprobar_envios');
  return (
    <section id="bandeja" className="lista-inicio ag-panel" aria-labelledby="ag-bandeja-titulo">
      <header className="lista-cabeza cinta-lista ag-cinta-indigo">
        <span className="kpi-sector-icono"><IconoBuzon /></span>
        <h2 id="ag-bandeja-titulo">Bandeja de aprobación</h2>
        <span className="lista-cantidad cinta-cantidad">{filas.length}<span className="ag-oculto"> pendientes</span></span>
        {filas.length > 1 && (
          <button type="button" className="boton boton-primario ag-todos" disabled={ocupado || !puedeAprobar} title={sinPermiso} aria-describedby={puedeAprobar ? undefined : 'ag-sin-permiso'} onClick={() => onResolver([...filas], 'aprobar')}>
            Aprobar todos ({filas.length})
          </button>
        )}
      </header>
      {!puedeAprobar && <p id="ag-sin-permiso" className="ag-permiso"><IconoCandado />{sinPermiso}</p>}
      {internos.length > 0 && (
        <div className="ag-internos">
          <h3>Avisos internos al analista <span className="ag-interno-chip">Interno</span></h3>
          <p className="ag-internos-nota">No se aprueban ni le llegan al cliente.</p>
          <ul>
            {internos.map((r) => {
              const nombre = (r.clienteId === null ? undefined : nombres[r.clienteId]) ?? 'Comercio';
              return (
              <li key={r.id}>
                <span className="ag-medalla" data-agente="cobranza" aria-hidden="true"><IconoAgente agente="cobranza" /></span>
                <div>
                  <strong>{nombre}</strong>
                  <p>{r.detalle.startsWith(`${nombre}: `) ? r.detalle.slice(nombre.length + 2) : r.detalle}</p>
                </div>
              </li>
              );
            })}
          </ul>
        </div>
      )}
      {filas.length === 0
        ? <VacioAgentes icono={<IconoBuzon />} titulo="No hay mensajes por aprobar">Lo que preparen los agentes aparece acá, un mensaje por cliente y día.</VacioAgentes>
        : (
          <ul className="lista-filas">
            {filas.map((f) => (
              <li key={f.clave} className="ag-fila">
                <span className="ag-medalla" data-agente={principal(f.agentes)} aria-hidden="true"><IconoAgente agente={principal(f.agentes)} /></span>
                <div className="ag-fila-info">
                  <div className="ag-fila-titulo">
                    <strong>{f.titulo}</strong>
                    <span className="ag-canal">{f.clienteId === null ? <><IconoCandado />Correo interno</> : <><IconoCanal canal={f.canal} />{ETIQUETA_CANAL[f.canal]}</>}</span>
                  </div>
                  <span className="ag-fila-partes">
                    {f.partes.map((p) => <span key={p} className="ag-parte" data-parte={p}>{ETIQUETA_PARTE[p]}</span>)}
                  </span>
                  <small>{f.agentes.map((a) => CATALOGO[a].nombre).join(' + ')} · {formatearFechaLarga(f.fecha)}</small>
                </div>
                <div className="ag-fila-botones">
                  <button type="button" className="boton" disabled={ocupado || !puedeAprobar} title={sinPermiso} onClick={() => onResolver([f], 'rechazar')}>Rechazar</button>
                  <button type="button" className="boton boton-primario" disabled={ocupado || !puedeAprobar} title={sinPermiso} onClick={() => onResolver([f], 'aprobar')}>Aprobar</button>
                </div>
                <MensajeDeBandeja fila={f} configCobranza={configCobranza} />
              </li>
            ))}
          </ul>
        )}
    </section>
  );
}
