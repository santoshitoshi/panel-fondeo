'use client';

// El informe mensual al cliente (agente 1, D63) para toda la cartera, como lo usan la Central de envíos y la sección "Agentes" (D87):
// una sola copia de la lectura y escritura del `Guardado` de cada comercio en localStorage y de "Simular envío del mes".
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  aprobarTodos, registrarEnviados, registrarPendientes, simularEnvioDelMes, textoResultadoSimulacion,
  type ComercioEnvio, type Contacto, type GuardadosPorComercio, type PedidoEnvio,
} from '../../core/centralEnvios.ts';
import { claveGuardado, leerGuardado, serializarGuardado } from '../../core/envios.ts';
import { enviarInformesDelMes } from '../envios/acciones.ts';
import { sonar } from '../sonido/sonar.ts';

export type Aviso = { texto: string; error: boolean };

type Entrada = { comercios: readonly ComercioEnvio[]; contactos: Readonly<Record<string, Contacto>>; fechaCorte: string; puedeAprobar: boolean };

export function useEnviosMensuales({ comercios, contactos, fechaCorte, puedeAprobar }: Entrada) {
  const [guardados, setGuardados] = useState<GuardadosPorComercio>({});
  const [cargado, setCargado] = useState(false); // hasta leer localStorage no se guarda nada, para no pisar lo que había
  const [sinAlmacenamiento, setSinAlmacenamiento] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const escrito = useRef(new Map<string, string>()); // lo último que se leyó o escribió por comercio: solo se guarda lo que cambió

  // localStorage se lee cuando se pide (el servidor no lo tiene, y otro panel pudo cambiarlo) y puede fallar.
  const leer = useCallback(() => {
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

  const activar = (clienteId: string, activo: boolean) =>
    setGuardados((g) => ({ ...g, [clienteId]: { ...(g[clienteId] ?? leerGuardado(null)), config: { ...(g[clienteId] ?? leerGuardado(null)).config, activo } } }));
  const activarTodos = (activo = true) => setGuardados((g) => Object.fromEntries(comercios.map(({ clienteId }) => {
    const actual = g[clienteId] ?? leerGuardado(null);
    return [clienteId, { ...actual, config: { ...actual.config, activo } }];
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

  /** "Simular envío del mes" para toda la cartera. Devuelve el texto del resultado para el último resultado del agente. */
  const simular = async (): Promise<Aviso | null> => {
    if (ocupado) return null;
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
    const fallo = error !== null && enviados === 0 && r.enviar.length > 0;
    if (fallo) sonar('error');
    else if (enviados > 0) sonar('envio-aprobado');
    const resultado = { texto: fallo ? error! : textoResultadoSimulacion({ ...r.resultado, pendientes: r.resultado.pendientes + aPendiente, aEnviar: r.resultado.aEnviar - aPendiente }, enviados), error: fallo };
    setAviso(resultado);
    setOcupado(false);
    return resultado;
  };

  return { guardados, setGuardados, cargado, sinAlmacenamiento, ocupado, aviso, setAviso, leer, activar, activarTodos, aprobar, simular };
}
