'use client';

import { Enlace } from './Enlace.tsx';
import { useRef } from 'react';
import {
  filasCentral, ordenarFilasCentral, pendientesDeAprobacion, resumenCentral,
  type ComercioEnvio, type Contacto, type EstadoMes,
} from '../../core/centralEnvios.ts';
import { ETIQUETA_CANAL } from '../../core/envios.ts';
import { formatearFechaLarga, nombreMes } from '../../core/formato.ts';
import { motivoSinPermiso } from '../../core/permisos.ts';
import { useEnviosMensuales } from '../agentes/useEnviosMensuales.ts';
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
  /** 'portada' (por defecto): el botón blanco de la portada de Inicio. 'enlace': un enlace de tarjeta, desde la sección Agentes (D87). */
  variante?: 'portada' | 'enlace';
  /** Estado compartido con quien lo abre (la sección Agentes); si no viene, la Central lleva el suyo. */
  envios?: ReturnType<typeof useEnviosMensuales>;
};

const ETIQUETA_ESTADO: Record<EstadoMes, string> = {
  inactivo: 'Envío inactivo', sin_datos: 'Sin mes con datos', sin_enviar: 'Sin enviar este mes', pendiente: 'Pendiente de aprobación', enviado: 'Enviado (simulado)',
};

/**
 * Botón "Agentes" de la portada de Inicio y su panel "Central de envíos" (D68): el envío mensual de D63 para toda la cartera.
 * Lee y escribe lo mismo que el panel "Agentes" de cada comercio (localStorage). Todo es simulado: no se envía nada real.
 */
export function CentralEnvios({ comercios, contactos, fechaCorte, puedeAprobar, variante = 'portada', envios }: Props) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const propio = useEnviosMensuales({ comercios, contactos, fechaCorte, puedeAprobar });
  const { guardados, sinAlmacenamiento, ocupado, aviso, setAviso, leer, activar, activarTodos, aprobar, simular } = envios ?? propio;

  const abrir = () => {
    setAviso(null);
    leer();
    dialogo.current?.showModal();
    sonar('informe-listo'); // la lista ya está leída y armada (D79)
  };

  const filas = ordenarFilasCentral(filasCentral(comercios, guardados));
  const resumen = resumenCentral(filas);
  const pendientes = pendientesDeAprobacion(comercios, guardados);

  return (
    <>
      {variante === 'portada'
        ? <button type="button" className="portada-boton portada-boton-agentes" onClick={abrir} aria-haspopup="dialog"><IconoAgentes />Agentes</button>
        : <button type="button" className="boton ag-enlace" onClick={abrir} aria-haspopup="dialog">Abrir la Central de envíos</button>}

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
            <button type="button" className="boton" onClick={() => activarTodos()} disabled={ocupado || resumen.activos === resumen.comercios}>Activar envío en todos</button>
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
