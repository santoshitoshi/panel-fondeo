'use client';

import { Enlace } from './Enlace.tsx';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  aprobarTodos, filasCentral, ordenarFilasCentral, pendientesDeAprobacion, registrarEnviados, registrarPendientes, resumenCentral, simularEnvioDelMes, textoResultadoSimulacion,
  type ComercioEnvio, type Contacto, type EstadoMes, type GuardadosPorComercio, type PedidoEnvio,
} from '../../core/centralEnvios.ts';
import { claveGuardado, ETIQUETA_CANAL, leerGuardado, serializarGuardado } from '../../core/envios.ts';
import { formatearFechaLarga, nombreMes } from '../../core/formato.ts';
import { motivoSinPermiso } from '../../core/permisos.ts';
import { enviarInformesDelMes } from '../envios/acciones.ts';
import { IconoAgentes } from './Cabecera.tsx';
import { IconoBuzon, IconoCheck, IconoInfo, IconoPower, IconoReloj } from './IconosEnvio.tsx';
import { sonar } from '../sonido/sonar.ts';
import { Interruptor } from './Interruptor.tsx';
import { PanelLateral } from './PanelLateral.tsx';

type Props = {
  comercios: readonly ComercioEnvio[];
  contactos: Readonly<Record<string, Contacto>>;
  /** Día del corte de los datos: la fecha de las entradas del historial. */
  fechaCorte: string;
  /** Si el rol de la sesión puede aprobar (D70). El servidor lo vuelve a validar: esto solo deshabilita los botones. */
  puedeAprobar: boolean;
};

const ETIQUETA_ESTADO: Record<EstadoMes, string> = {
  inactivo: 'Envío inactivo', sin_datos: 'Sin mes con datos', sin_enviar: 'Sin enviar este mes', pendiente: 'Pendiente de aprobación', enviado: 'Enviado (simulado)',
};

/**
 * Botón "Agentes" de la portada de Inicio y su panel "Central de envíos" (D68): el envío mensual de D63 para toda la cartera.
 * Lee y escribe lo mismo que el panel "Agentes" de cada comercio (localStorage). Todo es simulado: no se envía nada real.
 */
export function CentralEnvios({ comercios, contactos, fechaCorte, puedeAprobar }: Props) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const [guardados, setGuardados] = useState<GuardadosPorComercio>({});
  const [cargado, setCargado] = useState(false); // hasta leer localStorage no se guarda nada, para no pisar lo que había
  const [sinAlmacenamiento, setSinAlmacenamiento] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState<{ texto: string; error: boolean } | null>(null);
  const escrito = useRef(new Map<string, string>()); // lo último que se leyó o escribió por comercio: solo se guarda lo que cambió

  // localStorage se lee al abrir (el servidor no lo tiene, y el panel de un comercio pudo cambiarlo) y puede fallar.
  const leerTodo = useCallback(() => {
    const leidos: Record<string, ReturnType<typeof leerGuardado>> = {};
    try {
      for (const { clienteId } of comercios) {
        const g = leerGuardado(window.localStorage.getItem(claveGuardado(clienteId)));
        leidos[clienteId] = g;
        escrito.current.set(clienteId, serializarGuardado(g));
      }
    } catch {
      setSinAlmacenamiento(true);
    }
    setGuardados(leidos);
    setCargado(true);
  }, [comercios]);

  useEffect(() => {
    if (!cargado) return;
    try {
      for (const [clienteId, g] of Object.entries(guardados)) {
        const texto = serializarGuardado(g);
        if (escrito.current.get(clienteId) === texto) continue;
        window.localStorage.setItem(claveGuardado(clienteId), texto);
        escrito.current.set(clienteId, texto);
      }
    } catch {
      setSinAlmacenamiento(true);
    }
  }, [guardados, cargado]);

  const abrir = () => {
    setAviso(null);
    leerTodo();
    dialogo.current?.showModal();
    sonar('informe-listo'); // la lista ya está leída y armada (D79)
  };

  const filas = ordenarFilasCentral(filasCentral(comercios, guardados));
  const resumen = resumenCentral(filas);
  const pendientes = pendientesDeAprobacion(comercios, guardados);

  const activar = (clienteId: string, activo: boolean) =>
    setGuardados((g) => ({ ...g, [clienteId]: { ...(g[clienteId] ?? leerGuardado(null)), config: { ...(g[clienteId] ?? leerGuardado(null)).config, activo } } }));
  const activarTodos = () => setGuardados((g) => Object.fromEntries(comercios.map(({ clienteId }) => {
    const actual = g[clienteId] ?? leerGuardado(null);
    return [clienteId, { ...actual, config: { ...actual.config, activo: true } }];
  })));

  /** Pide al servidor armar y enviar (simulado) cada informe; devuelve lo que confirmó. Un error del pedido entero no confirma nada. */
  const enviar = async (pedidos: PedidoEnvio[], aprobacion: boolean): Promise<{ enviados: (PedidoEnvio & { fecha: string })[]; pendientes: PedidoEnvio[]; error: string | null }> => {
    try {
      const r = await enviarInformesDelMes(pedidos, aprobacion);
      return r.ok ? { enviados: r.enviados, pendientes: r.pendientes, error: r.fallidos.length > 0 ? `${r.fallidos.length} sin poder enviar.` : null } : { enviados: [], pendientes: [], error: r.error };
    } catch {
      return { enviados: [], pendientes: [], error: 'No pudimos enviar los informes. Intenta de nuevo.' };
    }
  };

  const aprobar = async (lista: PedidoEnvio[]) => {
    if (lista.length === 0 || ocupado || !puedeAprobar) return;
    setOcupado(true);
    setAviso(null);
    const { enviados, error } = await enviar(lista, true);
    setGuardados((g) => aprobarTodos(g, enviados, fechaCorte));
    if (error !== null || enviados.length === 0) sonar('error');
    else sonar(lista.length > 1 ? 'aprobar-todos' : 'envio-aprobado');
    setAviso(error !== null ? { texto: error, error: true } : { texto: `${enviados.length} ${enviados.length === 1 ? 'informe enviado' : 'informes enviados'} (simulado).`, error: false });
    setOcupado(false);
  };

  const simular = async () => {
    if (ocupado) return;
    setOcupado(true);
    setAviso(null);
    const r = simularEnvioDelMes(comercios, guardados, contactos, fechaCorte, !puedeAprobar);
    setGuardados(r.guardados);
    let enviados = 0;
    let aPendiente = 0; // los que el servidor dejó pendientes porque el rol no puede enviar sin aprobación (D71)
    let error: string | null = null;
    if (r.enviar.length > 0) {
      const respuesta = await enviar(r.enviar, false); // lo que sale acá no pasó por una aprobación: el "día de envío" simulado
      enviados = respuesta.enviados.length;
      aPendiente = respuesta.pendientes.length;
      error = respuesta.error;
      setGuardados((g) => registrarPendientes(registrarEnviados(g, respuesta.enviados, contactos), respuesta.pendientes, contactos, fechaCorte));
    }
    if (error !== null && enviados === 0 && r.enviar.length > 0) sonar('error');
    else if (enviados > 0) sonar('envio-aprobado');
    setAviso({ texto: error !== null && enviados === 0 && r.enviar.length > 0 ? error : textoResultadoSimulacion({ ...r.resultado, pendientes: r.resultado.pendientes + aPendiente, aEnviar: r.resultado.aEnviar - aPendiente }, enviados), error: error !== null && enviados === 0 && r.enviar.length > 0 });
    setOcupado(false);
  };

  return (
    <>
      <button type="button" className="portada-boton portada-boton-agentes" onClick={abrir} aria-haspopup="dialog"><IconoAgentes />Agentes</button>

      <PanelLateral dialogoRef={dialogo} titulo="Central de envíos" subtitulo={`Informe mensual a los clientes · datos al ${formatearFechaLarga(fechaCorte)}`}>
        <div className="panel-ia-cuerpo">
          <dl className="central-resumen">
            <div><span className="casilla-icono"><IconoPower /></span><dt>Activos</dt><dd>{resumen.activos}<small> de {resumen.comercios}</small></dd></div>
            <div><span className="casilla-icono"><IconoBuzon /></span><dt>Sin enviar</dt><dd>{resumen.sinEnviar}</dd></div>
            <div><span className="casilla-icono"><IconoReloj /></span><dt>Pendientes</dt><dd>{resumen.pendientes}</dd></div>
            <div><span className="casilla-icono"><IconoCheck /></span><dt>Enviados</dt><dd>{resumen.enviados}</dd></div>
          </dl>

          <div className="central-acciones">
            <button type="button" className="boton boton-primario" onClick={simular} disabled={ocupado || resumen.activos === 0}>Simular envío del mes</button>
            <button type="button" className="boton" onClick={() => aprobar(pendientes)} disabled={ocupado || pendientes.length === 0 || !puedeAprobar} title={puedeAprobar ? undefined : motivoSinPermiso('aprobar_envios')} aria-describedby={puedeAprobar ? undefined : 'central-sin-permiso'}>Aprobar todos{pendientes.length > 0 ? ` (${pendientes.length})` : ''}</button>
            <button type="button" className="boton" onClick={activarTodos} disabled={ocupado || resumen.activos === resumen.comercios}>Activar envío en todos</button>
          </div>
          {!puedeAprobar && <p id="central-sin-permiso" className="envio-nota">{motivoSinPermiso('aprobar_envios')}</p>}
          <div aria-live="polite" className="central-aviso">
            {aviso !== null && <p className={aviso.error ? 'ia-error' : 'vacio'} role={aviso.error ? 'alert' : 'status'}>{aviso.texto}</p>}
            {sinAlmacenamiento && <p className="vacio" role="status">Este navegador no deja guardar la configuración: los cambios valen hasta que cierres la página.</p>}
          </div>

          <h3 className="envio-titulo central-titulo"><span className="envio-titulo-icono"><IconoAgentes /></span>Comercios</h3>
          <ul className="envio-lista">
            {filas.map((f) => (
              <li key={f.clienteId} className="envio-entrada central-fila">
                <div>
                  <strong><Enlace href={`/comercio/${encodeURIComponent(f.clienteId)}`}>{f.nombre}</Enlace></strong>
                  <small>{f.activo ? `${ETIQUETA_CANAL[f.canal]}${f.mes === null ? '' : ` · ${nombreMes(f.mes)}`}${f.requiereAprobacion ? ' · con aprobación' : ''}` : 'Sin envío automático'}</small>
                </div>
                <span className="envio-estado" data-estado={f.estado}>{ETIQUETA_ESTADO[f.estado]}</span>
                <div className="central-controles">
                  {f.estado === 'pendiente' && f.mes !== null && (
                    <button type="button" className="boton" disabled={ocupado || !puedeAprobar} title={puedeAprobar ? undefined : motivoSinPermiso('aprobar_envios')} onClick={() => aprobar([{ clienteId: f.clienteId, mes: f.mes!, canal: f.canal }])}>Aprobar</button>
                  )}
                  <Interruptor checked={f.activo} aria-label={`Envío activo de ${f.nombre}`} onChange={(activo) => activar(f.clienteId, activo)} />
                </div>
              </li>
            ))}
          </ul>
        </div>
        <footer className="panel-ia-pie">
          <p className="caja-info">
            <span className="caja-info-icono"><IconoInfo /></span>
            <span><strong>Demostración.</strong> No se envía nada real. Cada cliente recibe solo sus datos (ventas, pagos, saldo y próxima cuota), nunca los de otro comercio ni datos internos. Los envíos quedan solo en este navegador.</span>
          </p>
        </footer>
      </PanelLateral>
    </>
  );
}
