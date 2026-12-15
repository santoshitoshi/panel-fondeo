'use client';

import type { ReactNode } from 'react';
import { CATALOGO, type AgenteId } from '../../core/agentes.ts';
import type { UltimoResultado } from '../../core/almacenAgentes.ts';
import { formatearFechaLarga } from '../../core/formato.ts';
import { Trazos } from './Casilla.tsx';
import { Interruptor } from './Interruptor.tsx';

const ICONOS: Record<AgenteId, ReactNode> = {
  informe_cliente: <Trazos><rect x="3.5" y="5.5" width="17" height="13" rx="2.5" /><path d="M4 7.5l8 6 8-6" /></Trazos>,
  informe_prestamista: <Trazos><path d="M3.5 10l8.5-5 8.5 5" /><path d="M5.5 10v7M10 10v7M14 10v7M18.5 10v7M3.5 20h17" /></Trazos>,
  cobranza: <Trazos><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></Trazos>,
  resumen_diario: <Trazos><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M4 10h16M8 3v4M16 3v4M9 15l2 2 4-4" /></Trazos>,
};

const DESTINO = { cliente: 'Clientes', prestamista: 'Prestamista', analista: 'Analista · interno' } as const;
const TONO: Record<UltimoResultado['tono'], string> = { ok: 'Listo', pendiente: 'Pendiente', vacio: 'Sin novedades', error: 'Con error' };

type Props = {
  agente: AgenteId;
  activo: boolean;
  onActivo: (activo: boolean) => void;
  /** Texto de la próxima ejecución (`proximaEnTexto`). */
  proxima: string;
  ultimo: UltimoResultado | null;
  /** Una línea de contexto debajo de la descripción (por ejemplo, cuántos comercios tienen el envío activo). */
  contexto?: string | undefined;
  ocupado: boolean;
  onSimular: () => void;
  /** Lo que se agrega al pie, junto a "Simular ahora" (por ejemplo, el enlace a la Central de envíos). */
  pie?: ReactNode | undefined;
  /** Controles de configuración del agente, entre los datos y el pie. */
  configuracion?: ReactNode;
};

/** Tarjeta de un agente (D87): activar o desactivar, próxima ejecución, último resultado y "Simular ahora". Solo presentación. */
export function TarjetaAgente({ agente, activo, onActivo, proxima, ultimo, contexto, ocupado, onSimular, pie, configuracion }: Props) {
  const info = CATALOGO[agente];
  return (
    <article className="ag-tarjeta" data-agente={agente} data-tic="tarjeta-agente" aria-labelledby={`ag-${agente}`}>
      <header className="ag-cabeza">
        <span className="ag-icono" aria-hidden="true">{ICONOS[agente]}</span>
        <div className="ag-titulo">
          <h3 id={`ag-${agente}`}>{info.nombre}</h3>
          <span className="ag-destino">{DESTINO[info.destino]}</span>
        </div>
        <Interruptor checked={activo} onChange={onActivo} aria-label={`${activo ? 'Desactivar' : 'Activar'} ${info.nombre}`} />
      </header>
      <p className="ag-descripcion">{info.descripcion}</p>
      {contexto !== undefined && <p className="ag-contexto">{contexto}</p>}
      <dl className="ag-datos">
        <div>
          <dt>Próxima ejecución</dt>
          <dd data-apagado={!activo}>{proxima}</dd>
        </div>
        <div>
          <dt>Último resultado</dt>
          <dd>
            {ultimo === null ? <span className="ag-sin">Todavía no se ejecutó</span> : (
              <>
                <span className="ag-resultado" data-tono={ultimo.tono}>{TONO[ultimo.tono]}</span>
                <span className="ag-resultado-texto">{ultimo.texto}</span>
                <small>{formatearFechaLarga(ultimo.fecha)}</small>
              </>
            )}
          </dd>
        </div>
      </dl>
      {configuracion}
      <footer className="ag-pie">
        <button type="button" className="boton ag-simular" onClick={onSimular} disabled={ocupado}>{ocupado ? 'Ejecutando…' : 'Simular ahora'}</button>
        {pie}
      </footer>
    </article>
  );
}
