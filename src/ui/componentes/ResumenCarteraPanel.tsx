'use client';

import { Enlace, useConFecha } from './Enlace.tsx';
import { useCallback, useId, useRef, useState, type KeyboardEvent } from 'react';
import { textoSinAcciones, tituloAcciones } from '../../core/cobranza.ts';
import { formatearCentavos, formatearFechaLarga, formatearPorcentaje } from '../../core/formato.ts';
import type { ProyeccionCobranza } from '../../core/proyeccionCartera.ts';
import type { ResumenCartera, TemaResumen } from '../../core/resumenCartera.ts';
import { resumirLaCartera } from '../analisis/acciones.ts';
import { IconoDescarga, IconoDestello } from './Cabecera.tsx';
import { IconoInfo } from './IconosEnvio.tsx';
import { sonar } from '../sonido/sonar.ts';
import { PanelLateral } from './PanelLateral.tsx';
import { CifraTarjeta, ICONO_ACCIONES, ICONO_PROYECCION, ICONO_RIESGOS, PuntoClave, TarjetaPanel, TitularTarjeta } from './PiezasAnalisis.tsx';

type Pestania = 'mensual' | 'proyeccion';
type Carga = { estado: 'cargando' } | { estado: 'error'; mensaje: string } | { estado: 'listo'; resumen: ResumenCartera };

const PESTANIAS: { id: Pestania; titulo: string }[] = [{ id: 'mensual', titulo: 'Mensual' }, { id: 'proyeccion', titulo: 'Proyección' }];
const TEMAS: Record<TemaResumen, string> = { cobranza: 'Cobranza', saldo: 'Saldo por cobrar', ventas: 'Ventas', sectores: 'Sectores' };

function Mensual({ resumen, momento }: { resumen: ResumenCartera; momento: string }) {
  return (
    <article className="analisis">
      <TitularTarjeta etiquetaOrigen={resumen.origen.etiqueta} tono={resumen.tono}>{resumen.titular}</TitularTarjeta>
      <ul className="hallazgos">
        {resumen.puntos.map((p) => <PuntoClave key={p.tema} tema={p.tema} etiqueta={TEMAS[p.tema]} clave={p.clave}>{p.texto}</PuntoClave>)}
      </ul>
      <TarjetaPanel titulo="Principales riesgos" icono={ICONO_RIESGOS}>
        <ul className="resumen-lista">
          {resumen.riesgos.map((t) => <li key={t}>{t}</li>)}
        </ul>
      </TarjetaPanel>
      <TarjetaPanel titulo={tituloAcciones(momento)} icono={ICONO_ACCIONES}>
        {resumen.acciones.length === 0 ? <p className="vacio">{textoSinAcciones(momento)}</p> : (
          <ul className="resumen-acciones">
            {resumen.acciones.map((a) => (
              <li key={`${a.tipo}-${a.clienteId}`}>
                <Enlace href={`/comercio/${encodeURIComponent(a.clienteId)}`} data-tic="fila-comercio">{a.nombre}</Enlace>
                <span className={`chip-severidad ${a.tipo === 'riesgo' ? 'severidad-riesgo' : 'severidad-ok'}`}>{a.tipo === 'riesgo' ? 'Riesgo' : 'Renovación'}</span>
                <small>{a.texto}</small>
              </li>
            ))}
          </ul>
        )}
      </TarjetaPanel>
    </article>
  );
}

/** Barra con lo que hay que cobrar (100%), la banda de la peor a la mejor semana y la marca de la estimación central. */
function FilaProyeccion({ p }: { p: ProyeccionCobranza }) {
  const pct = (monto: number) => (p.esperado === 0 ? 0 : (monto / p.esperado) * 100);
  return (
    <li className="proy-fila">
      <div className="proy-cabeza">
        <strong>A {p.dias} días</strong>
        <small>hasta el {formatearFechaLarga(p.hasta)}</small>
      </div>
      <p className="proy-valor">{formatearCentavos(p.cobranza.central)}</p>
      <div className="proy-barra" role="img" aria-label={`Cobranza esperada ${formatearCentavos(p.cobranza.central)}, entre ${formatearCentavos(p.cobranza.bajo)} y ${formatearCentavos(p.cobranza.alto)}, de ${formatearCentavos(p.esperado)} por cobrar`}>
        <i className="proy-banda" style={{ left: `${pct(p.cobranza.bajo)}%`, width: `${Math.max(1, pct(p.cobranza.alto) - pct(p.cobranza.bajo))}%` }} />
        <i className="proy-central" style={{ left: `${pct(p.cobranza.central)}%` }} />
      </div>
      <small>Entre {formatearCentavos(p.cobranza.bajo)} y {formatearCentavos(p.cobranza.alto)} · de {formatearCentavos(p.esperado)} por cobrar</small>
    </li>
  );
}

function Proyeccion({ resumen }: { resumen: ResumenCartera }) {
  if (resumen.proyecciones.length === 0) return <p className="vacio">Faltan semanas con cuotas por vencer para estimar la cobranza.</p>;
  const { tasa } = resumen.proyecciones[0]!;
  return (
    <div className="proyeccion">
      <dl className="cifras-tarjetas">
        <CifraTarjeta icono={ICONO_PROYECCION.ventas} etiqueta="Tasa de cobranza" pie={`De ${formatearPorcentaje(tasa.bajo)} la peor semana a ${formatearPorcentaje(tasa.alto)} la mejor`}>{formatearPorcentaje(tasa.central)}</CifraTarjeta>
      </dl>
      <p className="resumen-intro">Cobranza esperada: lo que vence más lo atrasado, por la tasa de cobranza de las últimas semanas.</p>
      <ul className="proy-lista">{resumen.proyecciones.map((p) => <FilaProyeccion key={p.dias} p={p} />)}</ul>
      <p className="ia-leyenda proy-leyenda">
        <span><i className="ia-sw ia-sw-banda" />Peor a mejor semana</span>
        <span><i className="ia-sw ia-sw-central" />Estimación central</span>
      </p>
      <p className="caja-info" role="note">
        <span className="caja-info-icono"><IconoInfo /></span>
        <span><strong>Es una estimación, no una garantía.</strong> Repite el ritmo de cobranza de las últimas semanas: no considera tendencia, estacionalidad ni feriados.</span>
      </p>
    </div>
  );
}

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
