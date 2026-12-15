'use client';

import { useEffect, useId, useRef, useState } from 'react';
import {
  agregarEnviado, agregarPendiente, aprobar, CANALES, claveGuardado, DIA_MAXIMO, DIA_MINIMO, ETIQUETA_CANAL, ETIQUETA_ESTADO_ENVIO, leerGuardado, puedeSimular, serializarGuardado,
  type CanalEnvio, type ConfigEnvio, type Guardado,
} from '../../core/envios.ts';
import { formatearFechaLarga, nombreMes } from '../../core/formato.ts';
import { textoParaCliente, type InformeParaCliente } from '../../core/informeParaCliente.ts';
import { motivoSinPermiso } from '../../core/permisos.ts';
import type { Destinatario } from '../../providers/interfaces.ts';
import { cambiarRequiereAprobacion, enviarInformeMensual } from '../envios/acciones.ts';
import { IconoAgentes, IconoDescarga } from './Cabecera.tsx';
import { PanelLateral } from './PanelLateral.tsx';

type Props = {
  clienteId: string;
  nombre: string;
  /** Día del corte de los datos: la fecha de las entradas del historial. */
  fechaCorte: string;
  destinatario: Destinatario;
  /** El informe del mes que se enviaría, ya con la lista blanca del cliente. null si todavía no hay un mes con datos. */
  informe: InformeParaCliente | null;
  /** Si el rol de la sesión puede aprobar (D70). El servidor lo vuelve a validar: esto solo deshabilita el botón. */
  puedeAprobar: boolean;
};

const DIAS = Array.from({ length: DIA_MAXIMO - DIA_MINIMO + 1 }, (_, i) => DIA_MINIMO + i);
const direccion = (d: Destinatario, canal: CanalEnvio): string => (canal === 'email' ? d.email : d.whatsapp);

/** Botón "Agentes" del encabezado del detalle y su panel: envío automático (simulado) del informe mensual al cliente (D63). */
export function EnvioMensual({ clienteId, nombre, fechaCorte, destinatario, informe, puedeAprobar }: Props) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const idBase = useId();
  const [guardado, setGuardado] = useState<Guardado>(() => leerGuardado(null));
  const [cargado, setCargado] = useState(false); // hasta leer localStorage no se guarda nada, para no pisar lo que había
  const [sinAlmacenamiento, setSinAlmacenamiento] = useState(false);
  const [enviando, setEnviando] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // localStorage se lee después de hidratar (el servidor no lo tiene) y puede fallar (modo privado, cuota, bloqueado).
  useEffect(() => {
    try {
      setGuardado(leerGuardado(window.localStorage.getItem(claveGuardado(clienteId))));
    } catch {
      setSinAlmacenamiento(true);
    }
    setCargado(true);
  }, [clienteId]);

  useEffect(() => {
    if (!cargado) return;
    try {
      window.localStorage.setItem(claveGuardado(clienteId), serializarGuardado(guardado));
    } catch {
      setSinAlmacenamiento(true);
    }
  }, [guardado, cargado, clienteId]);

  const { config, historial } = guardado;
  const puedeDesactivarAprobacion = puedeAprobar; // mismos roles que aprobar (permisos.ts: aprobar_envios y desactivar_aprobacion)
  const cambiar = (parcial: Partial<ConfigEnvio>) => setGuardado((g) => ({ ...g, config: { ...g.config, ...parcial } }));
  const texto = informe === null ? null : textoParaCliente(informe);
  const destino = direccion(destinatario, config.canal);
  const idEntrada = (mes: string, canal: CanalEnvio) => `${mes}-${canal}`;

  // Apagar la aprobación lo autoriza el servidor según el rol; prenderla no necesita permiso (D71).
  const cambiarAprobacion = async (requiere: boolean) => {
    setError(null);
    try {
      const r = await cambiarRequiereAprobacion(requiere);
      if (r.ok) cambiar({ requiereAprobacion: requiere });
      else setError(r.error);
    } catch {
      setError('No pudimos cambiar la opción. Intenta de nuevo.');
    }
  };

  // No hay un programador real: este botón hace como si hubiera llegado el día de envío.
  const simular = async () => {
    if (informe === null || !config.activo || !puedeSimular(guardado, informe.mes, config.canal)) return;
    const entrada = { mes: informe.mes, canal: config.canal, destinatario: destino, fecha: fechaCorte };
    const id = idEntrada(informe.mes, config.canal);
    const alPendiente = (g: Guardado) => agregarPendiente(g, entrada, id);
    if (config.requiereAprobacion || !puedeDesactivarAprobacion) { // quien no puede saltarse la aprobación siempre deja pendiente (D71)
      setGuardado(alPendiente);
      return;
    }
    await enviar(id, informe.mes, config.canal, false, (g, fecha) => agregarEnviado(g, { ...entrada, fecha }, id), alPendiente);
  };

  const enviar = async (id: string, mes: string, canal: CanalEnvio, aprobacion: boolean, aplicar: (g: Guardado, fecha: string) => Guardado, alPendiente?: (g: Guardado) => Guardado) => {
    setEnviando(id);
    setError(null);
    try {
      const r = await enviarInformeMensual(clienteId, mes, canal, aprobacion);
      if (!r.ok) setError(r.error);
      else if ('pendiente' in r) setGuardado((g) => (alPendiente ? alPendiente(g) : g)); // el servidor no lo envió: el rol no puede enviar sin aprobación
      else setGuardado((g) => aplicar(g, r.fecha));
    } catch {
      setError('No pudimos enviar el informe. Intenta de nuevo.');
    } finally {
      setEnviando(null);
    }
  };

  const sePuedeSimular = informe !== null && config.activo && puedeSimular(guardado, informe.mes, config.canal);

  return (
    <>
      <button type="button" className="boton" onClick={() => dialogo.current?.showModal()} aria-haspopup="dialog"><IconoAgentes />Agentes</button>

      <PanelLateral dialogoRef={dialogo} titulo="Envío automático del informe mensual" subtitulo={nombre}>
        <div className="panel-ia-cuerpo">
          <section className="envio-seccion" aria-labelledby={`${idBase}-config`}>
            <h3 id={`${idBase}-config`}>Configuración</h3>
            <label className="interruptor">
              <input type="checkbox" role="switch" checked={config.activo} onChange={(e) => cambiar({ activo: e.target.checked })} />
              <span>Activar envío mensual</span>
            </label>
            <div className="envio-campos">
              <div className="panel-ia-control">
                <label htmlFor={`${idBase}-dia`}>Día de envío</label>
                <select id={`${idBase}-dia`} value={config.dia} onChange={(e) => cambiar({ dia: Number(e.target.value) })}>
                  {DIAS.map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
                <small>de cada mes</small>
              </div>
              <div className="panel-ia-control">
                <span id={`${idBase}-canal`}>Canal</span>
                <div className="segmentos segmentos-chico" role="group" aria-labelledby={`${idBase}-canal`}>
                  {CANALES.map((c) => (
                    <button key={c} type="button" className="segmento-boton" aria-pressed={c === config.canal} onClick={() => cambiar({ canal: c })}>{ETIQUETA_CANAL[c]}</button>
                  ))}
                </div>
              </div>
              <dl className="envio-destinatario">
                <dt>Destinatario</dt>
                <dd>{destinatario.contacto}<br />{destino} <small>(dato ficticio de la demostración)</small></dd>
              </dl>
            </div>
            <label className="interruptor">
              <input type="checkbox" checked={config.requiereAprobacion || !puedeDesactivarAprobacion} disabled={!puedeDesactivarAprobacion} aria-describedby={puedeDesactivarAprobacion ? undefined : `${idBase}-sin-permiso`} onChange={(e) => cambiarAprobacion(e.target.checked)} />
              <span>Requiere aprobación antes de enviar</span>
            </label>
            {!puedeDesactivarAprobacion && <p id={`${idBase}-sin-permiso`} className="envio-nota">{motivoSinPermiso('desactivar_aprobacion')}</p>}
            {sinAlmacenamiento && <p className="vacio" role="status">Este navegador no deja guardar la configuración: los cambios valen hasta que cierres la página.</p>}
          </section>

          <section className="envio-seccion" aria-labelledby={`${idBase}-vista`}>
            <h3 id={`${idBase}-vista`}>Vista previa de lo que recibe el cliente</h3>
            {texto === null || informe === null ? (
              <p className="vacio">Todavía no hay un mes con datos para armar el informe.</p>
            ) : (
              <>
                <article className="envio-mensaje" aria-label={`Mensaje de ${informe.etiquetaMes}`}>
                  <p className="envio-asunto">{texto.asunto}</p>
                  <p className="envio-cuerpo">{texto.cuerpo}</p>
                </article>
                <a className="boton" download href={`/informe/${encodeURIComponent(clienteId)}/cliente/pdf?mes=${encodeURIComponent(informe.mes)}`}>
                  <IconoDescarga />Descargar el PDF del cliente
                </a>
                <p className="envio-nota">El cliente ve solo sus ventas, medios de pago, producto más vendido, pagos, saldo, próxima cuota y fecha estimada de saldo.</p>
              </>
            )}
          </section>

          <section className="envio-seccion" aria-labelledby={`${idBase}-historial`}>
            <h3 id={`${idBase}-historial`}>Historial de envíos</h3>
            <div className="envio-simular">
              <button type="button" className="boton" onClick={simular} disabled={!sePuedeSimular || enviando !== null}>Simular el día de envío</button>
              <small>
                {!config.activo ? 'Activa el envío para simularlo.' : informe !== null && !sePuedeSimular ? `Ya hay un envío de ${informe.etiquetaMes} por ${ETIQUETA_CANAL[config.canal]}.` : 'No hay un programador real: esto hace como si llegara el día.'}
              </small>
            </div>
            <div aria-live="polite">
              {!puedeAprobar && historial.some((e) => e.estado === 'pendiente_aprobacion') && <p className="envio-nota">{motivoSinPermiso('aprobar_envios')}</p>}
              {error !== null && <p className="ia-error" role="alert">{error}</p>}
              {historial.length === 0 ? <p className="vacio">Todavía no hay envíos.</p> : (
                <ul className="envio-lista">
                  {historial.map((e) => (
                    <li key={e.id} className="envio-entrada">
                      <div>
                        <strong>{ETIQUETA_CANAL[e.canal]} · {nombreMes(e.mes)}</strong>
                        <small>{e.destinatario} · {formatearFechaLarga(e.fecha)}</small>
                      </div>
                      <span className="envio-estado" data-estado={e.estado}>{ETIQUETA_ESTADO_ENVIO[e.estado]}</span>
                      {e.estado === 'pendiente_aprobacion' && (
                        <button type="button" className="boton boton-primario" disabled={enviando !== null || !puedeAprobar} title={puedeAprobar ? undefined : motivoSinPermiso('aprobar_envios')} onClick={() => enviar(e.id, e.mes, e.canal, true, (g, fecha) => aprobar(g, e.id, fecha))}>
                          Aprobar y enviar
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        </div>
        <footer className="panel-ia-pie">
          <small>Demostración: no se envía nada real. Los envíos son simulados y solo quedan en este navegador.</small>
        </footer>
      </PanelLateral>
    </>
  );
}
