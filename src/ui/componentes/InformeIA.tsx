'use client';

import { useCallback, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import type { AnalisisMensual } from '../../core/analisisDemo.ts';
import { HORIZONTES, proyectarHorizonte, type Horizonte, type Proyeccion } from '../../core/proyeccion.ts';
import type { ResumenPrestamo } from '../../core/prestamo.ts';
import { analizarMesDelComercio } from '../analisis/acciones.ts';
import { AnalisisMensualVista } from './AnalisisMensualVista.tsx';
import { IconoAgentes, IconoCerrar, IconoDescarga, IconoDestello } from './Cabecera.tsx';
import { ProyeccionVista } from './ProyeccionVista.tsx';

export type MesOpcion = { mes: string; etiqueta: string; parcial: boolean };
type Pestania = 'mensual' | 'proyecciones';
type Carga = { estado: 'cargando' } | { estado: 'error'; mensaje: string } | { estado: 'listo'; analisis: AnalisisMensual };

type Props = {
  clienteId: string;
  nombre: string;
  fechaCorte: string;
  /** Del más nuevo al más viejo. */
  meses: readonly MesOpcion[];
  proyeccion: Proyeccion | null;
  estadoPrestamo: ResumenPrestamo;
};

const PESTANIAS: { id: Pestania; titulo: string }[] = [{ id: 'mensual', titulo: 'Análisis mensual' }, { id: 'proyecciones', titulo: 'Proyecciones' }];

/** Botones "Informe IA" y "Agentes" del encabezado del detalle, y el panel lateral que abre el primero (D62). */
export function InformeIA({ clienteId, nombre, fechaCorte, meses, proyeccion, estadoPrestamo }: Props) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const [visitado, setVisitado] = useState(false); // el contenido se monta al abrir y se queda: así no desaparece durante la animación de salida
  const [pestania, setPestania] = useState<Pestania>('mensual');
  const [mes, setMes] = useState(meses[0]?.mes ?? '');
  const [dias, setDias] = useState<Horizonte>(90);
  const [cargas, setCargas] = useState<Readonly<Record<string, Carga>>>({});
  const idTitulo = useId();
  const idBase = useId();

  const abrir = () => {
    setVisitado(true);
    dialogo.current?.showModal();
  };
  const cerrar = () => dialogo.current?.close();

  // El análisis de cada mes se pide al servidor una sola vez; la respuesta se guarda por mes, así que una respuesta tardía nunca pisa a otro mes.
  const pedidos = useRef(new Set<string>());
  const pedir = useCallback((m: string) => {
    pedidos.current.add(m);
    setCargas((previas) => ({ ...previas, [m]: { estado: 'cargando' } }));
    const fallo: Carga = { estado: 'error', mensaje: 'No pudimos armar el análisis. Intenta de nuevo.' };
    analizarMesDelComercio(clienteId, m)
      .then((r): Carga => (r.ok ? { estado: 'listo', analisis: r.analisis } : { estado: 'error', mensaje: r.error }))
      .catch((): Carga => fallo)
      .then((carga) => setCargas((previas) => ({ ...previas, [m]: carga })));
  }, [clienteId]);

  useEffect(() => {
    if (visitado && mes !== '' && !pedidos.current.has(mes)) pedir(mes);
  }, [visitado, mes, pedir]);

  const horizonte = useMemo(
    () => (proyeccion === null ? null : proyectarHorizonte(proyeccion, estadoPrestamo, fechaCorte, dias)),
    [proyeccion, estadoPrestamo, fechaCorte, dias],
  );

  const carga = cargas[mes];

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
      <button type="button" className="boton" onClick={abrir} aria-haspopup="dialog"><IconoDestello />Informe IA</button>
      <button type="button" className="boton" disabled><IconoAgentes />Agentes<span className="chip-pronto">Pronto</span></button>

      <dialog
        ref={dialogo}
        className="panel-ia"
        aria-labelledby={idTitulo}
        onClick={(e) => { if (e.target === e.currentTarget) cerrar(); }} // el diálogo no tiene padding: un clic directo en él es un clic en el fondo
      >
        <div className="panel-ia-marco">
          <header className="panel-ia-cabeza">
            <div>
              <h2 id={idTitulo}>Informe IA</h2>
              <p>{nombre}</p>
            </div>
            <button type="button" className="panel-ia-cerrar" onClick={cerrar} aria-label="Cerrar el panel"><IconoCerrar /></button>
          </header>

          <div className="panel-ia-pestanias" role="tablist" aria-label="Secciones del informe">
            {PESTANIAS.map((p) => (
              <button
                key={p.id} id={`${idBase}-tab-${p.id}`} type="button" role="tab" className="panel-ia-pestania"
                aria-selected={pestania === p.id} aria-controls={`${idBase}-panel-${p.id}`} tabIndex={pestania === p.id ? 0 : -1}
                onClick={() => setPestania(p.id)} onKeyDown={alTeclearPestania}
              >{p.titulo}</button>
            ))}
          </div>

          {visitado && (
            <div className="panel-ia-cuerpo">
              <section id={`${idBase}-panel-mensual`} role="tabpanel" aria-labelledby={`${idBase}-tab-mensual`} hidden={pestania !== 'mensual'}>
                <div className="panel-ia-control">
                  <label htmlFor={`${idBase}-mes`}>Mes</label>
                  <select id={`${idBase}-mes`} value={mes} onChange={(e) => setMes(e.target.value)}>
                    {meses.map((m) => <option key={m.mes} value={m.mes}>{m.etiqueta}{m.parcial ? ' (en curso)' : ''}</option>)}
                  </select>
                </div>
                <div aria-live="polite" aria-busy={carga === undefined || carga.estado === 'cargando'}>
                  {meses.length === 0 && <p className="vacio">Todavía no hay un mes con datos completos.</p>}
                  {(carga === undefined || carga.estado === 'cargando') && meses.length > 0 && <p className="vacio">Armando el análisis…</p>}
                  {carga?.estado === 'error' && <p className="ia-error" role="alert">{carga.mensaje} <button type="button" className="ia-reintentar" onClick={() => pedir(mes)}>Reintentar</button></p>}
                  {carga?.estado === 'listo' && <AnalisisMensualVista analisis={carga.analisis} />}
                </div>
              </section>

              <section id={`${idBase}-panel-proyecciones`} role="tabpanel" aria-labelledby={`${idBase}-tab-proyecciones`} hidden={pestania !== 'proyecciones'}>
                <div className="panel-ia-control">
                  <span id={`${idBase}-horizonte`}>Horizonte</span>
                  <div className="segmentos segmentos-chico" role="group" aria-labelledby={`${idBase}-horizonte`}>
                    {HORIZONTES.map((h) => (
                      <button key={h} type="button" className="segmento-boton" aria-pressed={h === dias} onClick={() => setDias(h)}>{h} días</button>
                    ))}
                  </div>
                </div>
                <ProyeccionVista proyeccion={proyeccion} horizonte={horizonte} />
              </section>
            </div>
          )}

          <footer className="panel-ia-pie">
            <a className="boton boton-primario" download href={`/informe/${encodeURIComponent(clienteId)}/analisis/pdf?mes=${encodeURIComponent(mes)}&dias=${dias}`}>
              <IconoDescarga />Descargar análisis (PDF)
            </a>
            <small>Incluye el mes y el horizonte elegidos.</small>
          </footer>
        </div>
      </dialog>
    </>
  );
}
