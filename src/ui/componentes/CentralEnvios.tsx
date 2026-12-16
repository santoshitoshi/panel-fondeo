'use client';

import type { Persona } from '../../core/actividad.ts';
import { Enlace } from './Enlace.tsx';
import { useRef } from 'react';
import {
  filasCentral, ordenarFilasCentral, resumenCentral,
  type ComercioEnvio, type Contacto, type EstadoMes,
} from '../../core/centralEnvios.ts';
import { ETIQUETA_CANAL } from '../../core/envios.ts';
import { formatearFechaLarga, nombreMes } from '../../core/formato.ts';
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
  /** Los mensajes los redacta la IA: todo pasa por la bandeja (D126). */
  aprobacionObligatoria: boolean;
  /** Quién está en la sesión: queda anotado como quien preparó lo que simule la Central. */
  persona?: Persona | null | undefined;
  /** 'portada' (por defecto): el botón blanco de la portada de Inicio. 'enlace': un enlace de tarjeta, desde la sección Agentes (D87). */
  variante?: 'portada' | 'enlace';
  /** Estado compartido con quien lo abre (la sección Agentes); si no viene, la Central lleva el suyo. */
  envios?: ReturnType<typeof useEnviosMensuales>;
  /** Al seguir el enlace a la bandeja desde la propia sección Agentes: muestra esa pestaña. */
  onVerBandeja?: () => void;
};

const ETIQUETA_ESTADO: Record<EstadoMes, string> = {
  inactivo: 'Envío inactivo', sin_datos: 'Sin mes con datos', sin_enviar: 'Sin enviar este mes', pendiente: 'Pendiente de aprobación', enviado: 'Enviado (simulado)',
};

/**
 * Botón "Agentes" de la portada de Inicio y su panel "Central de envíos" (D68): el envío mensual de D63 para toda la cartera.
 * Lee y escribe lo mismo que el panel "Agentes" de cada comercio (localStorage). Todo es simulado: no se envía nada real.
 */
export function CentralEnvios({ comercios, contactos, fechaCorte, puedeAprobar, aprobacionObligatoria, persona, variante = 'portada', envios, onVerBandeja }: Props) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const propio = useEnviosMensuales({ comercios, contactos, fechaCorte, puedeAprobar, aprobacionObligatoria, persona });
  const { guardados, sinAlmacenamiento, ocupado, aviso, setAviso, leer, activar, activarTodos, simular } = envios ?? propio;

  const abrir = () => {
    setAviso(null);
    leer();
    dialogo.current?.showModal();
    sonar('informe-listo'); // la lista ya está leída y armada (D79)
  };

  const filas = ordenarFilasCentral(filasCentral(comercios, guardados));
  const resumen = resumenCentral(filas);

  return (
    <>
      {variante === 'portada'
        ? <button type="button" className="b2b-vidrio b2b-vidrio-agentes" onClick={abrir} aria-haspopup="dialog"><IconoAgentes />Agentes</button>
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
            <button type="button" className="boton" onClick={() => activarTodos()} disabled={ocupado || resumen.activos === resumen.comercios}>Activar envío en todos</button>
          </div>
          {resumen.pendientes > 0 && (
            <p className="envio-nota">
              {resumen.pendientes} {resumen.pendientes === 1 ? 'informe espera' : 'informes esperan'} aprobación. Se aprueba en la <Enlace href="/agentes#bandeja" onClick={() => { dialogo.current?.close(); onVerBandeja?.(); }}>bandeja de Agentes</Enlace>, junto con lo de los demás agentes.
            </p>
          )}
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
                  <small>{f.activo ? `${ETIQUETA_CANAL[f.canal]}${f.mes === null ? '' : ` · ${nombreMes(f.mes)}`}${f.requiereAprobacion || aprobacionObligatoria ? ' · con aprobación' : ''}` : 'Sin envío automático'}</small>
                </div>
                <span className="envio-estado" data-estado={f.estado}>{ETIQUETA_ESTADO[f.estado]}</span>
                <div className="central-controles">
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
