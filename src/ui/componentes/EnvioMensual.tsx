'use client';

import { useEffect, useId, useRef, useState } from 'react';
import {
  agregarEnviado, agregarPendiente, aprobar, CANALES, claveGuardado, DIA_MAXIMO, DIA_MINIMO, ETIQUETA_CANAL, ETIQUETA_ESTADO_ENVIO, leerGuardado, puedeSimular, serializarGuardado,
  type CanalEnvio, type ConfigEnvio, type Guardado,
} from '../../core/envios.ts';
import { formatearFechaLarga, nombreMes } from '../../core/formato.ts';
import type { InformeParaCliente } from '../../core/informeParaCliente.ts';
import { APROBACION_OBLIGATORIA, motivoSinPermiso } from '../../core/permisos.ts';
import type { TextoMensaje } from '../../core/textoAprobado.ts';
import type { Destinatario } from '../../providers/interfaces.ts';
import type { Persona } from '../../core/actividad.ts';
import { cambiarRequiereAprobacion, enviarInformeMensual, textoDelInformeAhora } from '../envios/acciones.ts';
import { IconoAgentes, IconoCalendario, IconoDescarga } from './Cabecera.tsx';
import { IconoBuzon, IconoCandado, IconoCanal, IconoInfo, IconoPower, IconoReloj } from './IconosEnvio.tsx';
import { Interruptor } from './Interruptor.tsx';
import { sonar } from '../sonido/sonar.ts';
import { useConFecha } from './Enlace.tsx';
import { PanelLateral } from './PanelLateral.tsx';
import { VistaPreviaCliente } from './VistaPreviaCliente.tsx';
import { VistaPreviaCorreo } from './VistaPreviaCorreo.tsx';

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
  /** Quién está en la sesión: queda anotado como quien preparó el envío. */
  persona?: Persona | null | undefined;
  /** Los mensajes los redacta la IA: no se puede enviar sin aprobar, y la vista previa es el texto del servidor (D126). */
  aprobacionObligatoria: boolean;
};

const DIAS = Array.from({ length: DIA_MAXIMO - DIA_MINIMO + 1 }, (_, i) => DIA_MINIMO + i);
const direccion = (d: Destinatario, canal: CanalEnvio): string => (canal === 'email' ? d.email : d.whatsapp);

/** Botón "Agentes" del encabezado del detalle y su panel: envío automático (simulado) del informe mensual al cliente (D63). */
export function EnvioMensual({ clienteId, nombre, fechaCorte, destinatario, informe, puedeAprobar, persona = null, aprobacionObligatoria }: Props) {
  const conFecha = useConFecha();
  const dialogo = useRef<HTMLDialogElement>(null);
  const idBase = useId();
  const [guardado, setGuardado] = useState<Guardado>(() => leerGuardado(null));
  const [cargado, setCargado] = useState(false); // hasta leer localStorage no se guarda nada, para no pisar lo que había
  const [sinAlmacenamiento, setSinAlmacenamiento] = useState(false);
  const [enviando, setEnviando] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [textoIA, setTextoIA] = useState<TextoMensaje | null>(null);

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
  // Mismos roles que aprobar (permisos.ts: aprobar_envios y desactivar_aprobacion); con textos de IA, nadie.
  const puedeDesactivarAprobacion = puedeAprobar && !aprobacionObligatoria;
  const motivoSinDesactivar = aprobacionObligatoria ? APROBACION_OBLIGATORIA : motivoSinPermiso('desactivar_aprobacion');
  const faltaRevisar = aprobacionObligatoria && textoIA === null;
  const cambiar = (parcial: Partial<ConfigEnvio>) => setGuardado((g) => ({ ...g, config: { ...g.config, ...parcial } }));
  const destino = direccion(destinatario, config.canal);
  const idEntrada = (mes: string, canal: CanalEnvio) => `${mes}-${canal}`;

  // Apagar la aprobación lo autoriza el servidor según el rol; prenderla no necesita permiso (D71).
  const cambiarAprobacion = async (requiere: boolean) => {
    setError(null);
    try {
      const r = await cambiarRequiereAprobacion(requiere);
      if (r.ok) cambiar({ requiereAprobacion: requiere });
      else { setError(r.error); sonar('error'); }
    } catch {
      setError('No pudimos cambiar la opción. Intenta de nuevo.');
      sonar('error');
    }
  };

  // No hay un programador real: este botón hace como si hubiera llegado el día de envío.
  const simular = async () => {
    if (informe === null || !config.activo || !puedeSimular(guardado, informe.mes, config.canal)) return;
    const entrada = { mes: informe.mes, canal: config.canal, destinatario: destino, fecha: fechaCorte, preparadoPor: persona };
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
      if (!r.ok) { setError(r.error); sonar('error'); }
      else if ('pendiente' in r) setGuardado((g) => (alPendiente ? alPendiente(g) : g)); // el servidor no lo envió: el rol no puede enviar sin aprobación
      else { setGuardado((g) => aplicar(g, r.fecha)); sonar('envio-aprobado'); }
    } catch {
      setError('No pudimos enviar el informe. Intenta de nuevo.');
      sonar('error');
    } finally {
      setEnviando(null);
    }
  };

  // Suena el pop suave al abrir, cuando la vista previa y el historial ya están leídos (D79).
  const abrir = () => {
    dialogo.current?.showModal();
    if (cargado) sonar('informe-listo');
    if (aprobacionObligatoria && informe !== null) void pedirTexto(informe.mes); // en cada apertura: lo pudo descartar un rechazo
  };

  // El texto se pide al abrir: queda fijo en el servidor, así que se aprueba exactamente lo que se ve.
  const pedirTexto = async (mes: string) => {
    try {
      const r = await textoDelInformeAhora(clienteId, mes, config.canal);
      if (r.ok) setTextoIA(r.texto);
      else setError(r.error);
    } catch {
      setError('No pudimos armar el texto. Intenta de nuevo.');
    }
  };

  const sePuedeSimular = informe !== null && config.activo && puedeSimular(guardado, informe.mes, config.canal);

  return (
    <>
      <button type="button" className="boton boton-agentes" onClick={abrir} aria-haspopup="dialog"><IconoAgentes />Agentes</button>

      <PanelLateral dialogoRef={dialogo} titulo="Envío automático del informe mensual" subtitulo={nombre}>
        <div className="panel-ia-cuerpo">
          <section className="envio-tarjeta" aria-labelledby={`${idBase}-config`}>
            <h3 id={`${idBase}-config`} className="envio-titulo"><span className="envio-titulo-icono"><IconoPower /></span>Configuración</h3>
            <div className="envio-fila">
              <div className="envio-fila-texto">
                <span id={`${idBase}-activo`} className="envio-fila-titulo">Activar envío mensual</span>
                <small id={`${idBase}-activo-d`}>Cada mes se arma el informe y se envía al cliente el día elegido.</small>
              </div>
              <Interruptor checked={config.activo} onChange={(activo) => cambiar({ activo })} aria-labelledby={`${idBase}-activo`} aria-describedby={`${idBase}-activo-d`} />
            </div>
            <div className="envio-casillas">
              <div className="envio-casilla">
                <span className="casilla-icono"><IconoCalendario /></span>
                <label htmlFor={`${idBase}-dia`}>Día de envío</label>
                <div className="envio-casilla-valor">
                  <select id={`${idBase}-dia`} value={config.dia} onChange={(e) => cambiar({ dia: Number(e.target.value) })}>
                    {DIAS.map((d) => <option key={d} value={d}>{d}</option>)}
                  </select>
                  <small>de cada mes</small>
                </div>
              </div>
              <div className="envio-casilla">
                <span className="casilla-icono"><IconoCanal canal={config.canal} /></span>
                <span id={`${idBase}-canal`}>Canal</span>
                <div className="envio-casilla-valor">
                  <div className="segmentos segmentos-chico" role="group" aria-labelledby={`${idBase}-canal`}>
                    {CANALES.map((c) => (
                      <button key={c} type="button" className="segmento-boton" aria-pressed={c === config.canal} onClick={() => cambiar({ canal: c })}>{ETIQUETA_CANAL[c]}</button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
            <div className="contacto">
              <span className="contacto-icono" data-canal={config.canal}><IconoCanal canal={config.canal} /></span>
              <div className="contacto-datos">
                <small>Destinatario · {ETIQUETA_CANAL[config.canal]}</small>
                <strong>{destinatario.contacto}</strong>
                <span>{destino}</span>
              </div>
              <span className="chip-ficticio">Dato ficticio</span>
            </div>
            <div className="envio-fila envio-fila-aprobacion">
              <span className="envio-fila-icono"><IconoCandado /></span>
              <div className="envio-fila-texto">
                <span id={`${idBase}-aprob`} className="envio-fila-titulo">
                  Requiere aprobación
                  {!puedeDesactivarAprobacion && <span className="chip-requiere">{aprobacionObligatoria ? 'Obligatoria con IA' : 'Requiere Supervisor'}</span>}
                </span>
                <small id={`${idBase}-aprob-d`}>{puedeDesactivarAprobacion ? 'Un Supervisor aprueba cada envío antes de que salga.' : motivoSinDesactivar}</small>
              </div>
              <Interruptor checked={config.requiereAprobacion || !puedeDesactivarAprobacion} disabled={!puedeDesactivarAprobacion} onChange={cambiarAprobacion} aria-labelledby={`${idBase}-aprob`} aria-describedby={`${idBase}-aprob-d`} />
            </div>
            {sinAlmacenamiento && <p className="vacio" role="status">Este navegador no deja guardar la configuración: los cambios valen hasta que cierres la página.</p>}
          </section>

          <section className="envio-tarjeta" aria-labelledby={`${idBase}-vista`}>
            <h3 id={`${idBase}-vista`} className="envio-titulo"><span className="envio-titulo-icono"><IconoCanal canal={config.canal} /></span>Vista previa de lo que recibe el cliente</h3>
            {informe === null ? (
              <p className="vacio">Todavía no hay un mes con datos para armar el informe.</p>
            ) : (
              <>
                {!aprobacionObligatoria ? (
                  <VistaPreviaCliente informe={informe} canal={config.canal} destino={destino} contacto={destinatario.contacto} />
                ) : textoIA === null ? (
                  <p className="vacio" role="status">Armando el texto…</p>
                ) : (
                  <VistaPreviaCorreo
                    para={`${destinatario.contacto} <${destino}> · ${ETIQUETA_CANAL[config.canal]}`} asunto={textoIA.asunto} cuerpo={textoIA.cuerpo}
                    pie={textoIA.conIA ? <p className="ag-adjunto">Texto redactado con IA</p> : undefined}
                  />
                )}
                <a className="boton" download onClick={() => sonar('pdf-descargado')} href={conFecha(`/informe/${encodeURIComponent(clienteId)}/cliente/pdf?mes=${encodeURIComponent(informe.mes)}`)}>
                  <IconoDescarga />Descargar el PDF del cliente
                </a>
                <p className="caja-info">
                  <span className="caja-info-icono"><IconoInfo /></span>
                  <span>El cliente ve solo sus ventas, medios de pago, producto más vendido, pagos, saldo, próxima cuota y fecha estimada de saldo.</span>
                </p>
              </>
            )}
          </section>

          <section className="envio-tarjeta" aria-labelledby={`${idBase}-historial`}>
            <h3 id={`${idBase}-historial`} className="envio-titulo"><span className="envio-titulo-icono"><IconoReloj /></span>Historial de envíos</h3>
            <div className="envio-simular">
              <button type="button" className="boton" onClick={simular} disabled={!sePuedeSimular || enviando !== null}>Simular el día de envío</button>
              <small>
                {!config.activo ? 'Activa el envío para simularlo.' : informe !== null && !sePuedeSimular ? `Ya hay un envío de ${informe.etiquetaMes} por ${ETIQUETA_CANAL[config.canal]}.` : 'No hay un programador real: esto hace como si llegara el día.'}
              </small>
            </div>
            <div aria-live="polite">
              {!puedeAprobar && historial.some((e) => e.estado === 'pendiente_aprobacion') && <p className="envio-nota">{motivoSinPermiso('aprobar_envios')}</p>}
              {error !== null && <p className="ia-error" role="alert">{error}</p>}
              {historial.length === 0 ? (
                <div className="envio-vacio"><span className="envio-vacio-icono"><IconoBuzon /></span><strong>Todavía no hay envíos</strong><small>Cuando se envíe el primer informe, aparece aquí.</small></div>
              ) : (
                <ol className="linea-tiempo">
                  {historial.map((e) => (
                    <li key={e.id} className="linea-item" data-estado={e.estado}>
                      <span className="linea-punto"><IconoCanal canal={e.canal} /></span>
                      <div className="linea-contenido">
                        <div className="linea-cabeza">
                          <strong>{nombreMes(e.mes)}</strong>
                          <span className="envio-estado" data-estado={e.estado}>{ETIQUETA_ESTADO_ENVIO[e.estado]}</span>
                        </div>
                        <small>{formatearFechaLarga(e.fecha)} · {ETIQUETA_CANAL[e.canal]} · {e.destinatario}</small>
                        {e.estado === 'pendiente_aprobacion' && (
                          <button type="button" className="boton boton-primario" disabled={enviando !== null || !puedeAprobar || faltaRevisar} data-motivo={puedeAprobar ? undefined : motivoSinPermiso('aprobar_envios')} onClick={() => enviar(e.id, e.mes, e.canal, true, (g, fecha) => aprobar(g, e.id, fecha))}>
                            Aprobar y enviar
                          </button>
                        )}
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </section>
        </div>
        <footer className="panel-ia-pie">
          <p className="caja-info">
            <span className="caja-info-icono"><IconoInfo /></span>
            <span><strong>Demostración.</strong> No se envía nada real: los envíos son simulados y solo quedan en este navegador.</span>
          </p>
        </footer>
      </PanelLateral>
    </>
  );
}
