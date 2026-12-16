'use client';

import type { ReactNode } from 'react';
import { CATALOGO, type AgenteId } from '../../core/agentes.ts';
import type { UltimoResultado } from '../../core/almacenAgentes.ts';
import { formatearFechaLarga } from '../../core/formato.ts';
import { Casilla, Trazos } from './Casilla.tsx';
import { IconoAgente } from './IconoAgente.tsx';
import { IconoCheck, IconoReloj } from './IconosEnvio.tsx';
import { Interruptor } from './Interruptor.tsx';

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
    <article className="ag-tarjeta" data-agente={agente} data-apagado={activo ? undefined : ''} data-tic="tarjeta-agente" aria-labelledby={`ag-${agente}`}>
      <header className="ag-cinta">
        <span className="ag-icono" aria-hidden="true"><IconoAgente agente={agente} /></span>
        <div className="ag-titulo">
          <div className="ag-nombre">
            <h3 id={`ag-${agente}`}>{info.nombre}</h3>
            {!activo && <span className="ag-apagado">Apagado</span>}
          </div>
          <span className="ag-destino">{DESTINO[info.destino]}</span>
        </div>
        <Interruptor checked={activo} onChange={onActivo} aria-label={`${activo ? 'Desactivar' : 'Activar'} ${info.nombre}`} />
      </header>
      <p className="ag-descripcion">{info.descripcion}</p>
      <dl className="casillas-prestamo ag-casillas">
        <Casilla icono={<IconoReloj />} etiqueta="Próxima ejecución"><span className={activo ? undefined : 'ag-sin'}>{proxima}</span></Casilla>
        <Casilla icono={<IconoCheck />} etiqueta="Último resultado">
          {ultimo === null ? <span className="ag-sin">Todavía no se ejecutó</span> : (
            <span className="ag-ultimo">
              <span className="ag-resultado" data-tono={ultimo.tono}>{TONO[ultimo.tono]}</span>
              <span className="ag-resultado-texto">{ultimo.texto}</span>
              <small>{formatearFechaLarga(ultimo.fecha)}</small>
            </span>
          )}
        </Casilla>
      </dl>
      {contexto !== undefined && (
        <dl className="casillas-prestamo ag-casillas">
          <Casilla ancha icono={<Trazos><path d="M4 9l1.5-5h13L20 9" /><path d="M5 9v11h14V9" /><path d="M9 20v-6h6v6" /></Trazos>} etiqueta="Envío activo"><span className="ag-resultado-texto">{contexto}</span></Casilla>
        </dl>
      )}
      {configuracion}
      <footer className="ag-pie">
        <button type="button" className="boton boton-primario ag-simular" onClick={onSimular} disabled={ocupado}>{ocupado ? 'Ejecutando…' : 'Simular ahora'}</button>
        {pie}
      </footer>
    </article>
  );
}
