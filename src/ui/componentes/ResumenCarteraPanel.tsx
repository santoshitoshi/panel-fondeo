'use client';

import { useConFecha } from './Enlace.tsx';
import { useCallback, useId, useRef, useState, type KeyboardEvent } from 'react';
import { formatearFechaLarga } from '../../core/formato.ts';
import type { ResumenCartera } from '../../core/resumenCartera.ts';
import { resumirLaCartera } from '../analisis/acciones.ts';
import { IconoDescarga, IconoDestello } from './Cabecera.tsx';
import { sonar } from '../sonido/sonar.ts';
import { PanelLateral } from './PanelLateral.tsx';
import { Mensual, PESTANIAS, Proyeccion, type Pestania } from './ResumenCarteraVista.tsx';

type Carga = { estado: 'cargando' } | { estado: 'error'; mensaje: string } | { estado: 'listo'; resumen: ResumenCartera };

/** Botón "Informe IA" de la portada de Inicio y su panel "Resumen de la cartera" (D68), con el mismo marco lateral del detalle. */
export function ResumenCarteraPanel({ corte, momento }: { corte: string; /** "hoy" o "al 5 dic" (D83). */ momento: string }) {
  const conFecha = useConFecha();
  const dialogo = useRef<HTMLDialogElement>(null);
  const idBase = useId();
  const [pestania, setPestania] = useState<Pestania>('mensual');
  const [carga, setCarga] = useState<Carga | null>(null);

  // El resumen se pide al servidor al abrir por primera vez (o al reintentar); el panel queda montado y no vuelve a pedirlo.
  const pedir = useCallback(() => {
    setCarga({ estado: 'cargando' });
    resumirLaCartera()
      .then((r): Carga => (r.ok ? { estado: 'listo', resumen: r.resumen } : { estado: 'error', mensaje: r.error }))
      .catch((): Carga => ({ estado: 'error', mensaje: 'No pudimos armar el resumen. Intenta de nuevo.' }))
      .then((c) => {
        if (c.estado === 'listo') sonar('informe-listo');
        setCarga(c);
      });
  }, []);

  const abrir = () => {
    if (carga === null) pedir();
    dialogo.current?.showModal();
  };

  const alTeclearPestania = (e: KeyboardEvent<HTMLButtonElement>) => {
    const paso = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (paso === 0) return;
    e.preventDefault();
    const siguiente = PESTANIAS[(PESTANIAS.findIndex((p) => p.id === pestania) + paso + PESTANIAS.length) % PESTANIAS.length]!;
    setPestania(siguiente.id);
    document.getElementById(`${idBase}-tab-${siguiente.id}`)?.focus();
  };

  return (
    <>
      <button type="button" className="portada-boton portada-boton-ia" onClick={abrir} aria-haspopup="dialog"><IconoDestello />Informe IA</button>

      <PanelLateral dialogoRef={dialogo} titulo="Resumen de la cartera" subtitulo={`Datos al ${formatearFechaLarga(corte)}`}>
        <div className="panel-ia-pestanias" role="tablist" aria-label="Secciones del resumen">
          {PESTANIAS.map((p) => (
            <button
              key={p.id} id={`${idBase}-tab-${p.id}`} type="button" role="tab" className="panel-ia-pestania"
              aria-selected={pestania === p.id} aria-controls={`${idBase}-panel-${p.id}`} tabIndex={pestania === p.id ? 0 : -1}
              onClick={() => setPestania(p.id)} onKeyDown={alTeclearPestania}
            >{p.titulo}</button>
          ))}
        </div>

        <div className="panel-ia-cuerpo" aria-live="polite" aria-busy={carga === null || carga.estado === 'cargando'}>
          {(carga === null || carga.estado === 'cargando') && <p className="vacio">Armando el resumen…</p>}
          {carga?.estado === 'error' && <p className="ia-error" role="alert">{carga.mensaje} <button type="button" className="ia-reintentar" onClick={pedir}>Reintentar</button></p>}
          {carga?.estado === 'listo' && (
            <>
              <section id={`${idBase}-panel-mensual`} role="tabpanel" aria-labelledby={`${idBase}-tab-mensual`} hidden={pestania !== 'mensual'}><Mensual resumen={carga.resumen} momento={momento} /></section>
              <section id={`${idBase}-panel-proyeccion`} role="tabpanel" aria-labelledby={`${idBase}-tab-proyeccion`} hidden={pestania !== 'proyeccion'}><Proyeccion resumen={carga.resumen} /></section>
            </>
          )}
        </div>

        <footer className="panel-ia-pie">
          <a className="boton boton-primario" download onClick={() => sonar('pdf-descargado')} href={conFecha('/informe/cartera/resumen/pdf')}><IconoDescarga />Descargar resumen (PDF)</a>
          <small>Incluye las dos pestañas.</small>
        </footer>
      </PanelLateral>
    </>
  );
}
