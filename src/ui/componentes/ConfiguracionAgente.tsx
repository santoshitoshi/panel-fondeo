'use client';

import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { nombreDe } from '../../core/nombresDemo.ts';
import { DIA_MAXIMO, DIA_MINIMO } from '../../core/envios.ts';
import { ESCALONES, unidadDeEscalon, type AgenteId, type ConfigCobranza, type ConfigsAgentes, type Escalon } from '../../core/agentes.ts';
import { formatearFechaLarga } from '../../core/formato.ts';
import { textoParaPrestamista } from '../../core/informePrestamista.ts';
import type { ResumenCartera } from '../../core/resumenCartera.ts';
import { resumirLaCartera } from '../analisis/acciones.ts';
import { vistaPreviaCobranzaAhora, vistaPreviaResumenDiarioAhora } from '../agentes/acciones.ts';
import type { VistaPreviaDeCobranza } from '../agentes/ejecutar.ts';
import type { Entregado } from '../../core/ejecucionAgentes.ts';
import { sonar } from '../sonido/sonar.ts';
import { IconoDescarga } from './Cabecera.tsx';
import { Trazos } from './Casilla.tsx';
import { IconoReloj } from './IconosEnvio.tsx';
import { useConFecha } from './Enlace.tsx';
import { PanelLateral } from './PanelLateral.tsx';
import { ResumenCarteraVista } from './ResumenCarteraVista.tsx';
import { VistaPreviaCorreo } from './VistaPreviaCorreo.tsx';

type Props = {
  agente: Exclude<AgenteId, 'informe_cliente'>;
  configs: ConfigsAgentes;
  onConfigs: (cambiar: (c: ConfigsAgentes) => ConfigsAgentes) => void;
  /** Fecha de los datos (D83) y su etiqueta ("hoy" o "al 5 dic"). */
  fecha: string;
  momento: string;
  /** La tarjeta coloca los campos en su cuerpo y el botón de vista previa en el pie, con "Simular ahora". */
  render: (partes: { campos: ReactNode; boton: ReactNode }) => ReactNode;
};

type Carga<T> = { estado: 'cargando' } | { estado: 'error'; mensaje: string } | { estado: 'listo'; datos: T };

/** Pide la vista previa al servidor cada vez que se abre el panel: así siempre refleja la configuración de ese momento. */
function useVistaPrevia<T>(pedir: () => Promise<{ ok: true; datos: T } | { ok: false; error: string }>) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const [carga, setCarga] = useState<Carga<T> | null>(null);
  const abrir = useCallback(() => {
    setCarga({ estado: 'cargando' });
    dialogo.current?.showModal();
    pedir()
      .then((r): Carga<T> => (r.ok ? { estado: 'listo', datos: r.datos } : { estado: 'error', mensaje: r.error }))
      .catch((): Carga<T> => ({ estado: 'error', mensaje: 'No pudimos armar la vista previa. Intenta de nuevo.' }))
      .then((c) => {
        if (c.estado === 'listo') sonar('informe-listo');
        else sonar('error');
        setCarga(c);
      });
  }, [pedir]);
  return { dialogo, carga, abrir };
}

function Cuerpo<T>({ carga, children }: { carga: Carga<T> | null; children: (d: T) => ReactNode }) {
  return (
    <div className="panel-ia-cuerpo" aria-live="polite" aria-busy={carga === null || carga.estado === 'cargando'}>
      {(carga === null || carga.estado === 'cargando') && <p className="vacio">Armando la vista previa…</p>}
      {carga?.estado === 'error' && <p className="ia-error" role="alert">{carga.mensaje}</p>}
      {carga?.estado === 'listo' && children(carga.datos)}
    </div>
  );
}

const ICONO_CALENDARIO = <Trazos><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M4 10h16M8 3v4M16 3v4" /></Trazos>;
const ICONO_COMERCIO = <Trazos><path d="M4 9l1.5-5h13L20 9" /><path d="M5 9v11h14V9" /><path d="M9 20v-6h6v6" /></Trazos>;
const ICONO_HORA = <IconoReloj />;

/** Un ajuste en su casilla con ícono. */
function Campo({ icono, etiqueta, htmlFor, children }: { icono: ReactNode; etiqueta: string; htmlFor: string; children: ReactNode }) {
  return (
    <div className="ag-campo">
      <span className="casilla-icono" aria-hidden="true">{icono}</span>
      <label htmlFor={htmlFor}>{etiqueta}</label>
      <div className="ag-campo-control">{children}</div>
    </div>
  );
}

/** El ajuste del agente 1: es de solo lectura, porque se cambia comercio por comercio en la Central. */
export function EnvioActivo({ texto }: { texto: string }) {
  return (
    <div className="ag-config">
      <div className="ag-campo">
        <span className="casilla-icono" aria-hidden="true">{ICONO_COMERCIO}</span>
        <span className="ag-campo-titulo">Envío activo</span>
        <div className="ag-campo-control ag-resultado-texto">{texto}</div>
      </div>
    </div>
  );
}

const Nota = ({ children }: { children: ReactNode }) => <p className="caja-info ag-nota"><span><strong>Demostración.</strong> {children}</span></p>;

function Prestamista({ configs, onConfigs, fecha, momento, render }: Omit<Props, 'agente'>) {
  const conFecha = useConFecha();
  const id = useId();
  const pedir = useCallback(async () => {
    const r = await resumirLaCartera();
    return r.ok ? { ok: true as const, datos: r.resumen } : r;
  }, []);
  const { dialogo, carga, abrir } = useVistaPrevia<ResumenCartera>(pedir);
  return render({
    campos: (
      <div className="ag-config">
        <Campo icono={ICONO_CALENDARIO} etiqueta="Día de envío" htmlFor={`${id}-dia`}>
          <select id={`${id}-dia`} value={configs.prestamista.dia} onChange={(e) => onConfigs((c) => ({ ...c, prestamista: { ...c.prestamista, dia: Number(e.target.value) } }))}>
            {Array.from({ length: DIA_MAXIMO - DIA_MINIMO + 1 }, (_, i) => DIA_MINIMO + i).map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
        </Campo>
      </div>
    ),
    boton: (
      <>
      <button type="button" className="boton ag-vista" onClick={abrir} aria-haspopup="dialog">Vista previa</button>
      <PanelLateral dialogoRef={dialogo} titulo="Informe al prestamista" subtitulo={`Datos al ${formatearFechaLarga(fecha)}`}>
        <Cuerpo carga={carga}>
          {(resumen) => {
            const { asunto, cuerpo } = textoParaPrestamista(resumen);
            return (
              <>
                <VistaPreviaCorreo para="Prestamista <inversor@fondeo.example>" asunto={asunto} cuerpo={cuerpo} pie={<p className="ag-adjunto">Adjunto: resumen-cartera-{fecha}.pdf</p>} />
                <ResumenCarteraVista resumen={resumen} momento={momento} />
              </>
            );
          }}
        </Cuerpo>
        <footer className="panel-ia-pie">
          <a className="boton boton-primario" download onClick={() => sonar('pdf-descargado')} href={conFecha('/informe/cartera/resumen/pdf')}><IconoDescarga />Descargar resumen (PDF)</a>
          <Nota>Es el mismo resumen del botón «Informe IA». No se envía nada real.</Nota>
        </footer>
      </PanelLateral>
      </>
    ),
  });
}

type Borrador = Record<Escalon, string>;
const CAMPOS_COBRANZA: Record<Escalon, { etiqueta: string; min: number; max: number }> = {
  diasAntes: { etiqueta: 'Recordatorio', min: 1, max: 15 },
  diasAmable: { etiqueta: 'Aviso amable', min: 1, max: 60 },
  diasFirme: { etiqueta: 'Aviso firme', min: 1, max: 90 },
  diasAnalista: { etiqueta: 'Aviso al analista', min: 1, max: 120 },
};

/** Los escalones, o el motivo por el que no valen. Misma regla que `leerConfigs`: amable < firme < aviso al analista. */
function validarEscalones(b: Borrador): { ok: true; valores: Pick<ConfigCobranza, 'diasAntes' | 'diasAmable' | 'diasFirme' | 'diasAnalista'> } | { ok: false; error: string } {
  const n = (s: string) => (/^\d+$/.test(s.trim()) ? Number(s) : NaN);
  const v = { diasAntes: n(b.diasAntes), diasAmable: n(b.diasAmable), diasFirme: n(b.diasFirme), diasAnalista: n(b.diasAnalista) };
  for (const clave of ESCALONES) {
    const c = CAMPOS_COBRANZA[clave];
    if (!Number.isInteger(v[clave]) || v[clave] < c.min || v[clave] > c.max) return { ok: false, error: `${c.etiqueta}: un número entero de ${c.min} a ${c.max}.` };
  }
  if (!(v.diasAmable < v.diasFirme && v.diasFirme < v.diasAnalista)) return { ok: false, error: 'Los escalones tienen que crecer: amable, después firme, después aviso al analista.' };
  return { ok: true, valores: v };
}

const ETIQUETA_PASO = { recordatorio: 'Recordatorio', amable: 'Aviso amable', firme: 'Aviso firme' } as const;

function Cobranza({ configs, onConfigs, fecha, render }: Omit<Props, 'agente'>) {
  const id = useId();
  const c = configs.cobranza;
  const [borrador, setBorrador] = useState<Borrador>({ diasAntes: String(c.diasAntes), diasAmable: String(c.diasAmable), diasFirme: String(c.diasFirme), diasAnalista: String(c.diasAnalista) });
  // Si la configuración cambia desde afuera (se leyó de este navegador al cargar), el borrador la sigue.
  useEffect(() => {
    setBorrador({ diasAntes: String(c.diasAntes), diasAmable: String(c.diasAmable), diasFirme: String(c.diasFirme), diasAnalista: String(c.diasAnalista) });
  }, [c.diasAntes, c.diasAmable, c.diasFirme, c.diasAnalista]);
  const validacion = validarEscalones(borrador);

  const cambiar = (clave: keyof Borrador, valor: string) => {
    const siguiente = { ...borrador, [clave]: valor };
    setBorrador(siguiente);
    const v = validarEscalones(siguiente);
    if (v.ok) onConfigs((cs) => ({ ...cs, cobranza: { ...cs.cobranza, ...v.valores } })); // solo se guarda lo que vale
  };

  const pedir = useCallback(async () => {
    const r = await vistaPreviaCobranzaAhora(c);
    return r.ok ? { ok: true as const, datos: r.vista } : r;
  }, [c]);
  const { dialogo, carga, abrir } = useVistaPrevia<VistaPreviaDeCobranza>(pedir);

  return render({
    campos: (
    <div className="ag-config">
      <section className="ag-escalones" aria-labelledby={`${id}-escalones`}>
        <h4 id={`${id}-escalones`}>Escalones</h4>
        <ol className="ag-tiempo">
          {ESCALONES.map((clave) => {
            const { etiqueta, min, max } = CAMPOS_COBRANZA[clave];
            const { antes, despues } = unidadDeEscalon(clave, c[clave]);
            return (
              <li key={clave}>
                <label htmlFor={`${id}-${clave}`}>{etiqueta}</label>
                <span className="ag-cuando">
                  {antes !== '' && <span aria-hidden="true">{antes}</span>}
                  <input id={`${id}-${clave}`} type="number" inputMode="numeric" min={min} max={max} value={borrador[clave]} onChange={(e) => cambiar(clave, e.target.value)} aria-describedby={`${id}-${clave}-unidad ${id}-nota`} />
                  {despues !== '' && <span aria-hidden="true">{despues}</span>}
                </span>
                <span id={`${id}-${clave}-unidad`} className="ag-oculto">{clave === 'diasAntes' ? 'días antes del vencimiento' : 'día de atraso'}</span>
              </li>
            );
          })}
        </ol>
        <p id={`${id}-nota`} className="ag-escalones-nota">Antes del vencimiento y, después, por días de atraso.</p>
      </section>
      {!validacion.ok && <p className="ia-error" role="alert">{validacion.error} Mientras no valga, se sigue usando lo último guardado.</p>}
    </div>
    ),
    boton: (
      <>
      <button type="button" className="boton ag-vista" onClick={abrir} aria-haspopup="dialog">Vista previa</button>
      <PanelLateral dialogoRef={dialogo} titulo="Cobranza preventiva" subtitulo={`Datos al ${formatearFechaLarga(fecha)}`}>
        <Cuerpo carga={carga}>
          {(v) => (
            <>
              <dl className="central-resumen ag-cantidades">
                <div><dt>Recordatorios</dt><dd>{v.cantidades.recordatorio}</dd></div>
                <div><dt>Amables</dt><dd>{v.cantidades.amable}</dd></div>
                <div><dt>Firmes</dt><dd>{v.cantidades.firme}</dd></div>
                <div><dt>Avisos al analista</dt><dd>{v.cantidades.analista}</dd></div>
              </dl>
              {v.ejemplos.length === 0 && <p className="vacio">Con estos escalones no hay avisos para esta fecha.</p>}
              {v.ejemplos.map((e) => (
                <section key={e.paso} className="ag-ejemplo">
                  <h3>{ETIQUETA_PASO[e.paso]} · {e.comercio}</h3>
                  <VistaPreviaCorreo
                    para={`${e.comercio} (ejemplo)`} asunto={e.asunto} cuerpo={e.cuerpo}
                    pie={e.avisoAnalista === null ? undefined : <p className="ag-interno"><strong>Además, aviso interno al analista (no lo ve el cliente):</strong> {e.avisoAnalista}</p>}
                  />
                </section>
              ))}
            </>
          )}
        </Cuerpo>
        <footer className="panel-ia-pie"><Nota>Cada aviso lleva solo los datos de su comercio y una forma de contacto para acordar el pago. No se envía nada real.</Nota></footer>
      </PanelLateral>
      </>
    ),
  });
}

const etiquetaHora = (h: number): string => `${h % 12 === 0 ? 12 : h % 12}:00 ${h < 12 ? 'a. m.' : 'p. m.'}`;

function ResumenDiario({ configs, onConfigs, fecha, render }: Omit<Props, 'agente'>) {
  const id = useId();
  const pedir = useCallback(async () => {
    const r = await vistaPreviaResumenDiarioAhora(configs.cobranza);
    return r.ok ? { ok: true as const, datos: r.vista } : r;
  }, [configs.cobranza]);
  const { dialogo, carga, abrir } = useVistaPrevia<Entregado>(pedir);
  return render({
    campos: (
      <div className="ag-config">
        <Campo icono={ICONO_HORA} etiqueta="Hora de entrega" htmlFor={`${id}-hora`}>
          <select id={`${id}-hora`} value={configs.resumenDiario.hora} onChange={(e) => onConfigs((c) => ({ ...c, resumenDiario: { ...c.resumenDiario, hora: Number(e.target.value) } }))}>
            {Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{etiquetaHora(h)}</option>)}
          </select>
        </Campo>
      </div>
    ),
    boton: (
      <>
      <button type="button" className="boton ag-vista" onClick={abrir} aria-haspopup="dialog">Vista previa</button>
      <PanelLateral dialogoRef={dialogo} titulo="Resumen diario del analista" subtitulo={`Datos al ${formatearFechaLarga(fecha)}`}>
        <Cuerpo carga={carga}>
          {(v) => <VistaPreviaCorreo para={`${nombreDe('analista')} <${v.destinatario}>`} asunto={v.asunto} cuerpo={v.cuerpo} />}
        </Cuerpo>
        <footer className="panel-ia-pie"><Nota>Son las mismas «Acciones de hoy» de Inicio. Va a un correo interno y no necesita aprobación. No se envía nada real.</Nota></footer>
      </PanelLateral>
      </>
    ),
  });
}

/** Los ajustes de los agentes nuevos y su vista previa (D87), dentro de la tarjeta. El agente 1 se configura por comercio, en la Central. */
export function ConfiguracionAgente({ agente, ...resto }: Props) {
  switch (agente) {
    case 'informe_prestamista': return <Prestamista {...resto} />;
    case 'cobranza': return <Cobranza {...resto} />;
    case 'resumen_diario': return <ResumenDiario {...resto} />;
  }
}
