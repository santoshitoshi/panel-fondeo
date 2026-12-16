'use client';

import { useEffect, useState, type ComponentProps } from 'react';
import type { Persona } from '../../core/actividad.ts';
import { AGENTES, CATALOGO, proximaEjecucion, type AgenteId, type ConfigsAgentes } from '../../core/agentes.ts';
import { agentesEjecutados, aplicarEjecucion } from '../../core/agentesEjecutados.ts';
import { aplicarEntrega, aplicarPreparacion, proximaEnTexto } from '../../core/ejecucionAgentes.ts';
import type { ComercioEnvio, Contacto } from '../../core/centralEnvios.ts';
import type { CanalEnvio } from '../../core/envios.ts';
import { formatearFechaCorta, formatearFechaLarga } from '../../core/formato.ts';
import { aplicarResolucion, avisoDeResolucion, filasDeBandeja, type FilaBandeja } from '../../core/resolucionBandeja.ts';
import { entregarResumenAhora, prepararAgenteAhora, resolverMensajes } from '../agentes/acciones.ts';
import { useAlmacenAgentes } from '../agentes/useAlmacenAgentes.ts';
import { useEnviosMensuales } from '../agentes/useEnviosMensuales.ts';
import { sonar } from '../sonido/sonar.ts';
import { ActividadAgentes } from './ActividadAgentes.tsx';
import { BandejaAgentes } from './BandejaAgentes.tsx';
import { CentralEnvios } from './CentralEnvios.tsx';
import { IconoBuzon, IconoCheck, IconoPower } from './IconosEnvio.tsx';
import { ConfiguracionAgente, EnvioActivo } from './ConfiguracionAgente.tsx';
import { TarjetaAgente } from './TarjetaAgente.tsx';
import { TarjetaKpi } from './TarjetaKpi.tsx';
import { TarjetaBandeja, type PestaniaBandeja } from './TarjetaBandeja.tsx';

type Props = {
  /** Fecha de los datos que se está viendo (D83). */
  fecha: string;
  /** "hoy" o "al 5 dic" (D83): el título de las acciones del resumen. */
  momento: string;
  comercios: readonly ComercioEnvio[];
  contactos: Readonly<Record<string, Contacto>>;
  puedeAprobar: boolean;
  aprobacionObligatoria: boolean;
  /** Quién está en la sesión: solo para rotular lo que se anota en la pantalla; el servidor decide por la cookie firmada. */
  persona: Persona;
};

const plural = (n: number, uno: string, varios: string): string => `${n} ${n === 1 ? uno : varios}`;

type EnTarjetaProps = Omit<ComponentProps<typeof ConfiguracionAgente>, 'agente' | 'render'> & { agente: AgenteId; envioActivo: string; children: ComponentProps<typeof ConfiguracionAgente>['render'] };

/** El agente 1 se configura por comercio (en la Central): su tarjeta solo dice cuántos tienen el envío activo, sin vista previa. */
function AgenteEnTarjeta({ agente, envioActivo, children, ...resto }: EnTarjetaProps) {
  if (agente === 'informe_cliente') return <>{children({ campos: <EnvioActivo texto={envioActivo} />, boton: undefined })}</>;
  return <ConfiguracionAgente agente={agente} {...resto} render={children} />;
}

/** La sección "Agentes" (D87): los cuatro agentes con su tarjeta. La bandeja y la actividad comparten este mismo almacén. */
export function PanelAgentes({ fecha, momento, comercios, contactos, puedeAprobar, aprobacionObligatoria, persona }: Props) {
  const { almacen, setAlmacen, leer: leerAlmacen, sinAlmacenamiento } = useAlmacenAgentes();
  const envios = useEnviosMensuales({ comercios, contactos, fechaCorte: fecha, puedeAprobar, aprobacionObligatoria, persona });
  const { leer: leerEnvios, guardados } = envios;
  const [ejecutando, setEjecutando] = useState<AgenteId | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [resolviendo, setResolviendo] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [pestania, setPestania] = useState<PestaniaBandeja>('bandeja');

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
          setAlmacen((a) => aplicarEjecucion(a, 'informe_cliente', { fecha, texto: r.texto, tono: r.error ? 'error' : 'pendiente' }));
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

  const filas = filasDeBandeja(almacen.bandeja, guardados, nombres);
  const pendientes = filas.length;

  /** Aprobar o rechazar desde la bandeja. El servidor decide por el rol de la sesión y arma lo que se envía; acá solo se aplica lo que confirmó. */
  const resolver = async (lista: FilaBandeja[], decision: 'aprobar' | 'rechazar') => {
    if (lista.length === 0 || resolviendo || ejecutando !== null || envios.ocupado) return;
    setResolviendo(true);
    setError(null);
    setAviso(null);
    try {
      const r = await resolverMensajes(lista.map((f) => f.pedido), decision, configs.cobranza);
      if (!r.ok) throw new Error(r.error);
      const hecho = aplicarResolucion({ almacen, guardados }, lista, r.resultados, decision, r.por);
      setAlmacen((a) => aplicarResolucion({ almacen: a, guardados }, lista, r.resultados, decision, r.por).almacen);
      envios.setGuardados((g) => aplicarResolucion({ almacen, guardados: g }, lista, r.resultados, decision, r.por).guardados);
      if (hecho.fallidas > 0) {
        sonar('error');
        const motivos = [...new Set(r.resultados.flatMap((x) => (x.ok ? [] : [x.error])))].join(' ');
        setError(`${plural(hecho.fallidas, 'mensaje', 'mensajes')} sin poder procesar: siguen pendientes. ${motivos}`);
      } else if (decision === 'aprobar') sonar(lista.length > 1 ? 'aprobar-todos' : 'envio-aprobado');
      if (hecho.resueltas > 0) setAviso(avisoDeResolucion(decision, hecho.resueltas));
    } catch (e) {
      sonar('error');
      setError(e instanceof Error && e.message !== '' ? e.message : 'No pudimos procesar la bandeja. Intenta de nuevo.');
    } finally {
      setResolviendo(false);
    }
  };
  const ejecutados = agentesEjecutados(almacen, guardados, fecha);
  const agentesActivos = AGENTES.filter(activo).length;
  const internos = almacen.actividad.filter((r) => r.accion === 'tarea_analista' && r.fecha === fecha);

  return (
    <>
      <dl className="kpis-sector ag-resumen">
        <TarjetaKpi
          tono="ambar" icono={<IconoBuzon />} etiqueta="Pendientes de aprobación" valor={pendientes}
          pie={pendientes === 0 ? 'Nada por aprobar' : puedeAprobar ? 'Puedes aprobarlos en la bandeja' : 'Requieren Supervisor o Administrador'}
        />
        <TarjetaKpi
          tono="verde" icono={<IconoPower />} etiqueta="Agentes activos" className={agentesActivos === 0 ? 'ag-sin-activos' : undefined} valor={<>{agentesActivos}<small> de {AGENTES.length}</small></>}
          pie={agentesActivos === AGENTES.length ? 'Todos encendidos' : agentesActivos === 0 ? 'Todos apagados' : plural(AGENTES.length - agentesActivos, 'apagado', 'apagados')}
        />
        <TarjetaKpi tono="violeta" icono={<IconoCheck />} etiqueta={`Ejecutados el ${formatearFechaCorta(fecha)}`} valor={ejecutados.length} pie={ejecutados.length === 0 ? 'Ninguno todavía' : ejecutados.map((a) => CATALOGO[a].corto).join(', ')} />
      </dl>

      <div aria-live="polite">
        {error !== null && <p className="ia-error" role="alert">{error}</p>}
        {aviso !== null && <p className="vacio" role="status">{aviso}</p>}
        {sinAlmacenamiento && <p className="vacio" role="status">Este navegador no deja guardar la configuración: los cambios valen hasta que cierres la página.</p>}
      </div>

      <div className="ag-tarjetas">
        {AGENTES.map((agente) => (
          <AgenteEnTarjeta key={agente} agente={agente} configs={configs} onConfigs={(f) => setAlmacen((a) => ({ ...a, configs: f(a.configs) }))} fecha={fecha} momento={momento} envioActivo={`${plural(activos.length, 'comercio', 'comercios')} de ${comercios.length}`}>
            {({ campos, boton }) => (
              <TarjetaAgente
                agente={agente}
                activo={activo(agente)}
                onActivo={(v) => cambiarActivo(agente, v)}
                proxima={proximaEnTexto(proximaEjecucion(agente, configs, fecha, diasClientes))}
                ultimo={almacen.ultimos[agente] ?? null}
                ocupado={ejecutando === agente || (agente === 'informe_cliente' && envios.ocupado)}
                onSimular={() => void simular(agente)}
                configuracion={campos}
                pie={agente === 'informe_cliente' ? <CentralEnvios variante="enlace" envios={envios} comercios={comercios} contactos={contactos} fechaCorte={fecha} puedeAprobar={puedeAprobar} aprobacionObligatoria={aprobacionObligatoria} persona={persona} onVerBandeja={() => setPestania('bandeja')} /> : boton}
              />
            )}
          </AgenteEnTarjeta>
        ))}
      </div>

      <TarjetaBandeja
        pestania={pestania}
        onPestania={setPestania}
        pendientes={pendientes}
        registros={almacen.actividad.length}
        bandeja={<BandejaAgentes filas={filas} internos={internos} nombres={nombres} configCobranza={configs.cobranza} puedeAprobar={puedeAprobar} ocupado={resolviendo || ejecutando !== null || envios.ocupado} onResolver={(l, d) => void resolver(l, d)} />}
        actividad={<ActividadAgentes registros={almacen.actividad} />}
      />
    </>
  );
}
