'use client';

import { useEffect, useState } from 'react';
import type { Persona } from '../../core/actividad.ts';
import { AGENTES, proximaEjecucion, type AgenteId, type ConfigsAgentes } from '../../core/agentes.ts';
import { aplicarEntrega, aplicarPreparacion, proximaEnTexto } from '../../core/ejecucionAgentes.ts';
import type { ComercioEnvio, Contacto } from '../../core/centralEnvios.ts';
import type { CanalEnvio } from '../../core/envios.ts';
import { itemsDeGuardados } from '../../core/bandeja.ts';
import { unificarPorClienteYDia } from '../../core/mensajesDelDia.ts';
import { entregarResumenAhora, prepararAgenteAhora } from '../agentes/acciones.ts';
import { useAlmacenAgentes } from '../agentes/useAlmacenAgentes.ts';
import { useEnviosMensuales } from '../agentes/useEnviosMensuales.ts';
import { sonar } from '../sonido/sonar.ts';
import { CentralEnvios } from './CentralEnvios.tsx';
import { TarjetaAgente } from './TarjetaAgente.tsx';

type Props = {
  /** Fecha de los datos que se está viendo (D83). */
  fecha: string;
  comercios: readonly ComercioEnvio[];
  contactos: Readonly<Record<string, Contacto>>;
  puedeAprobar: boolean;
  /** Quién está en la sesión: solo para rotular lo que se anota en la pantalla; el servidor decide por la cookie firmada. */
  persona: Persona;
};

const plural = (n: number, uno: string, varios: string): string => `${n} ${n === 1 ? uno : varios}`;

/** La sección "Agentes" (D87): los cuatro agentes con su tarjeta. La bandeja y la actividad comparten este mismo almacén. */
export function PanelAgentes({ fecha, comercios, contactos, puedeAprobar, persona }: Props) {
  const { almacen, setAlmacen, leer: leerAlmacen, sinAlmacenamiento } = useAlmacenAgentes();
  const envios = useEnviosMensuales({ comercios, contactos, fechaCorte: fecha, puedeAprobar });
  const { leer: leerEnvios, guardados } = envios;
  const [ejecutando, setEjecutando] = useState<AgenteId | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    leerAlmacen();
    leerEnvios();
  }, [leerAlmacen, leerEnvios]);

  const configs = almacen.configs;
  const activos = comercios.filter((c) => guardados[c.clienteId]?.config.activo === true);
  const diasClientes = activos.map((c) => guardados[c.clienteId]!.config.dia);
  const nombres = Object.fromEntries(comercios.map((c) => [c.clienteId, c.nombre]));
  const canales = Object.fromEntries(comercios.map((c) => [c.clienteId, guardados[c.clienteId]?.config.canal ?? 'email'])) as Record<string, CanalEnvio>;

  const activo = (agente: AgenteId): boolean => {
    switch (agente) {
      case 'informe_cliente': return activos.length > 0;
      case 'informe_prestamista': return configs.prestamista.activo;
      case 'cobranza': return configs.cobranza.activo;
      case 'resumen_diario': return configs.resumenDiario.activo;
    }
  };

  const cambiarActivo = (agente: AgenteId, valor: boolean) => {
    if (agente === 'informe_cliente') {
      envios.activarTodos(valor);
      return;
    }
    const clave: Record<Exclude<AgenteId, 'informe_cliente'>, keyof ConfigsAgentes> = { informe_prestamista: 'prestamista', cobranza: 'cobranza', resumen_diario: 'resumenDiario' };
    setAlmacen((a) => ({ ...a, configs: { ...a.configs, [clave[agente]]: { ...a.configs[clave[agente]], activo: valor } } }));
  };

  const simular = async (agente: AgenteId) => {
    if (ejecutando !== null) return;
    setEjecutando(agente);
    setError(null);
    try {
      if (agente === 'informe_cliente') {
        const r = await envios.simular();
        if (r !== null) {
          setAlmacen((a) => ({ ...a, ultimos: { ...a.ultimos, informe_cliente: { fecha, texto: r.texto, tono: r.error ? 'error' : 'pendiente' } } }));
        }
      } else if (agente === 'resumen_diario') {
        const r = await entregarResumenAhora(configs.cobranza);
        if (!r.ok) throw new Error(r.error);
        setAlmacen((a) => aplicarEntrega(a, r.entregado, r.por));
      } else {
        const r = await prepararAgenteAhora(agente, configs.cobranza, canales);
        if (!r.ok) throw new Error(r.error);
        setAlmacen((a) => aplicarPreparacion(a, agente, r.preparado, r.por, guardados).almacen);
      }
    } catch (e) {
      sonar('error');
      setError(e instanceof Error && e.message !== '' ? e.message : 'No pudimos ejecutar el agente. Intenta de nuevo.');
    } finally {
      setEjecutando(null);
    }
  };

  const pendientes = unificarPorClienteYDia([...almacen.bandeja, ...itemsDeGuardados(guardados, nombres)]).length + almacen.bandeja.filter((i) => i.estado === 'pendiente' && i.clienteId === null).length;
  const ejecutadosHoy = new Set(almacen.actividad.filter((r) => r.fecha === fecha).map((r) => r.agente)).size;
  const agentesActivos = AGENTES.filter(activo).length;

  return (
    <>
      <dl className="ag-resumen">
        <div><dt>Pendientes de aprobación</dt><dd>{pendientes}</dd></div>
        <div><dt>Agentes activos</dt><dd>{agentesActivos}<small> de {AGENTES.length}</small></dd></div>
        <div><dt>Ejecutados en esta fecha</dt><dd>{ejecutadosHoy}</dd></div>
      </dl>

      <div aria-live="polite">
        {error !== null && <p className="ia-error" role="alert">{error}</p>}
        {sinAlmacenamiento && <p className="vacio" role="status">Este navegador no deja guardar la configuración: los cambios valen hasta que cierres la página.</p>}
      </div>

      <div className="ag-tarjetas">
        {AGENTES.map((agente) => (
          <TarjetaAgente
            key={agente}
            agente={agente}
            activo={activo(agente)}
            onActivo={(v) => cambiarActivo(agente, v)}
            proxima={proximaEnTexto(proximaEjecucion(agente, configs, fecha, diasClientes))}
            ultimo={almacen.ultimos[agente] ?? null}
            contexto={agente === 'informe_cliente' ? `${plural(activos.length, 'comercio tiene', 'comercios tienen')} el envío activo, de ${comercios.length}.` : undefined}
            ocupado={ejecutando === agente || (agente === 'informe_cliente' && envios.ocupado)}
            onSimular={() => void simular(agente)}
            pie={agente === 'informe_cliente' ? <CentralEnvios variante="enlace" envios={envios} comercios={comercios} contactos={contactos} fechaCorte={fecha} puedeAprobar={puedeAprobar} /> : undefined}
          />
        ))}
      </div>
    </>
  );
}
