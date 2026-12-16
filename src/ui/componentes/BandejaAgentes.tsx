'use client';

import { Fragment, useRef, useState } from 'react';
import { CATALOGO, type AgenteId, type ConfigCobranza } from '../../core/agentes.ts';
import type { RegistroActividad } from '../../core/actividad.ts';
import { ETIQUETA_PARTE } from '../../core/bandeja.ts';
import { ETIQUETA_CANAL } from '../../core/envios.ts';
import { conteoPorFiltro, filtrarFilas, FILAS_VISIBLES, FILTROS_BANDEJA, recortarFilas, resumenDeAprobacion, textoBotonAprobar, type FiltroBandeja } from '../../core/filtrosBandeja.ts';
import { formatearFechaLarga } from '../../core/formato.ts';
import { motivoSinPermiso } from '../../core/permisos.ts';
import type { FilaBandeja } from '../../core/resolucionBandeja.ts';
import { ConfirmarAprobacion } from './ConfirmarAprobacion.tsx';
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

/** La bandeja de aprobación única de los agentes (D87): un mensaje por cliente y día, de todos los agentes. Con filtros por agente (D89). */
export function BandejaAgentes({ filas, internos, nombres, configCobranza, puedeAprobar, ocupado, onResolver }: Props) {
  const sinPermiso = puedeAprobar ? undefined : motivoSinPermiso('aprobar_envios');
  const [filtro, setFiltro] = useState<FiltroBandeja>('todos');
  const [expandida, setExpandida] = useState(false);
  // Las filas que se están confirmando: se envía exactamente lo que el diálogo resumió.
  const [porConfirmar, setPorConfirmar] = useState<FilaBandeja[] | null>(null);
  const filtros = useRef<HTMLDivElement>(null);
  const conteo = conteoPorFiltro(filas);
  const filtradas = filtrarFilas(filas, filtro);
  const { visibles, ocultas } = recortarFilas(filtradas, expandida);
  // Los avisos internos salen de la cobranza: se ven en "Todos" y en "Cobranza".
  const avisos = filtro === 'todos' || filtro === 'cobranza' ? internos : [];
  const elegir = (f: FiltroBandeja) => {
    setFiltro(f);
    setExpandida(false);
  };
  return (
    <>
      {filas.length > 0 && (
        <div className="ag-filtros">
          <div ref={filtros} className="chips-filtro" role="group" aria-label="Filtrar por agente">
            {FILTROS_BANDEJA.map((f) => (
              <button key={f.id} type="button" className="chip-filtro" aria-pressed={filtro === f.id} onClick={() => elegir(f.id)}>{f.etiqueta} ({conteo[f.id]})</button>
            ))}
          </div>
          {filtradas.length > 0 && (filtro !== 'todos' || filtradas.length > 1) && (
            <button type="button" className="boton boton-primario ag-todos" disabled={ocupado || !puedeAprobar} title={sinPermiso} aria-describedby={puedeAprobar ? undefined : 'ag-sin-permiso'} aria-haspopup="dialog" onClick={() => setPorConfirmar(filtradas)}>
              {textoBotonAprobar(filtro, resumenDeAprobacion(filtradas))}
            </button>
          )}
        </div>
      )}
      {!puedeAprobar && <p id="ag-sin-permiso" className="ag-permiso"><IconoCandado />{sinPermiso}</p>}
      {avisos.length > 0 && (
        <div className="ag-internos">
          <h3>Avisos internos al analista <span className="ag-interno-chip">Interno</span></h3>
          <p className="ag-internos-nota">No se aprueban ni le llegan al cliente.</p>
          <ul>
            {avisos.map((r) => {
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
      {filtradas.length === 0
        ? <VacioAgentes icono={<IconoBuzon />} titulo={filtro === 'todos' ? 'No hay mensajes por aprobar' : `No hay mensajes de ${FILTROS_BANDEJA.find((f) => f.id === filtro)!.etiqueta} por aprobar`}>Lo que preparen los agentes aparece acá, un mensaje por cliente y día.</VacioAgentes>
        : (
          <ul className="lista-filas">
            {visibles.map((f) => (
              <li key={f.clave} className="ag-fila">
                <span className="ag-medalla" data-agente={principal(f.agentes)} aria-hidden="true"><IconoAgente agente={principal(f.agentes)} /></span>
                <div className="ag-fila-info">
                  <div className="ag-fila-titulo">
                    <strong>{f.titulo}</strong>
                    <span className="ag-canal">{f.clienteId === null ? <><IconoCandado />Correo interno</> : <><IconoCanal canal={f.canal} />{ETIQUETA_CANAL[f.canal]}</>}</span>
                  </div>
                  <span className="ag-fila-partes">
                    {f.partes.map((p, i) => (
                      <Fragment key={p}>
                        {i > 0 && <span className="ag-mas-parte">+</span>}
                        <span className="ag-parte" data-parte={p}>{ETIQUETA_PARTE[p]}</span>
                      </Fragment>
                    ))}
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
      {filtradas.length > FILAS_VISIBLES && (
        <button type="button" className="boton ag-mas" aria-expanded={expandida} onClick={() => setExpandida(!expandida)}>
          {expandida ? 'Ver menos' : `Ver todas (${ocultas} más)`}
        </button>
      )}
      {porConfirmar !== null && (
        <ConfirmarAprobacion
          resumen={resumenDeAprobacion(porConfirmar)}
          onCancelar={() => setPorConfirmar(null)}
          onConfirmar={() => {
            setPorConfirmar(null);
            // El botón de lote se deshabilita o desaparece al enviar: el foco queda en el filtro activo.
            filtros.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus();
            onResolver(porConfirmar, 'aprobar');
          }}
        />
      )}
    </>
  );
}
