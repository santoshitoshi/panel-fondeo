// Central de envíos de Inicio (D68): el envío mensual simulado (D63) visto para toda la cartera. Lógica pura.
//
// La configuración y el historial de cada comercio son los mismos de su panel "Agentes" (`Guardado`, en localStorage del
// navegador); acá solo se leen y se combinan. Nada se envía de verdad. Para cada envío, `armarSolicitudesDeEnvio` arma el
// informe de ESE comercio con la lista blanca del cliente (D63) a partir de su propio informe: no existe una ruta por la que
// los datos de un comercio lleguen a otro, ni los datos internos del prestamista a ninguno.

import type { FechaISO } from '../domain/types.ts';
import type { Mes } from './analisis.ts';
import type { Persona } from './actividad.ts';
import { CANALES, agregarEnviado, agregarPendiente, aprobar, leerGuardado, puedeSimular, type CanalEnvio, type Guardado } from './envios.ts';
import type { InformeCliente } from './informe.ts';
import { informeParaClienteDe, textoParaCliente } from './informeParaCliente.ts';
import type { SolicitudEnvio } from '../providers/interfaces.ts';

/** Un comercio de la lista y el mes que se le informaría (el último completo); null si todavía no tiene un mes con datos. */
export type ComercioEnvio = { clienteId: string; nombre: string; mes: Mes | null };
export type Contacto = { email: string; whatsapp: string };
export type GuardadosPorComercio = Readonly<Record<string, Guardado>>;
export type PedidoEnvio = { clienteId: string; mes: Mes; canal: CanalEnvio };

export type EstadoMes = 'inactivo' | 'sin_datos' | 'sin_enviar' | 'pendiente' | 'enviado';
export type FilaCentral = { clienteId: string; nombre: string; activo: boolean; canal: CanalEnvio; requiereAprobacion: boolean; mes: Mes | null; estado: EstadoMes };

const guardadoDe = (g: GuardadosPorComercio, clienteId: string): Guardado => g[clienteId] ?? leerGuardado(null);
const idEntrada = (mes: Mes, canal: CanalEnvio): string => `${mes}-${canal}`;
const direccion = (c: Contacto, canal: CanalEnvio): string => (canal === 'email' ? c.email : c.whatsapp);

export function filasCentral(comercios: readonly ComercioEnvio[], guardados: GuardadosPorComercio): FilaCentral[] {
  return comercios.map(({ clienteId, nombre, mes }) => {
    const g = guardadoDe(guardados, clienteId);
    const { activo, canal, requiereAprobacion } = g.config;
    const entrada = mes === null ? undefined : g.historial.find((e) => e.mes === mes && e.canal === canal);
    const estado: EstadoMes = !activo ? 'inactivo' : mes === null ? 'sin_datos' : entrada === undefined ? 'sin_enviar' : entrada.estado === 'pendiente_aprobacion' ? 'pendiente' : 'enviado';
    return { clienteId, nombre, activo, canal, requiereAprobacion, mes, estado };
  });
}

export type ResumenCentral = { comercios: number; activos: number; sinEnviar: number; pendientes: number; enviados: number };

export function resumenCentral(filas: readonly FilaCentral[]): ResumenCentral {
  return {
    comercios: filas.length,
    activos: filas.filter((f) => f.activo).length,
    sinEnviar: filas.filter((f) => f.estado === 'sin_enviar').length,
    pendientes: filas.filter((f) => f.estado === 'pendiente').length,
    enviados: filas.filter((f) => f.estado === 'enviado').length,
  };
}

export type ResultadoSimulacion = { pendientes: number; aEnviar: number; yaTenian: number; sinDatos: number; inactivos: number };

/**
 * "Simular envío del mes" para toda la cartera: hace como si hubiera llegado el día. Con aprobación previa el envío queda
 * pendiente (ya anotado en `guardados`); sin aprobación va en `enviar`, y quien lo envíe de verdad (el servidor) lo anota
 * después. Un comercio con ese mes y canal ya en su historial no se repite.
 */
export function simularEnvioDelMes(
  comercios: readonly ComercioEnvio[], guardados: GuardadosPorComercio, contactos: Readonly<Record<string, Contacto>>, fecha: FechaISO,
  /** Si es true (el rol no puede saltarse la aprobación, D71) todo queda pendiente, diga lo que diga la configuración. */
  forzarAprobacion = false,
  /** Quién lo prepara: queda anotado en cada pendiente. */
  por: Persona | null = null,
): { guardados: GuardadosPorComercio; enviar: PedidoEnvio[]; resultado: ResultadoSimulacion } {
  const nuevos: Record<string, Guardado> = { ...guardados };
  const enviar: PedidoEnvio[] = [];
  const resultado: ResultadoSimulacion = { pendientes: 0, aEnviar: 0, yaTenian: 0, sinDatos: 0, inactivos: 0 };
  for (const { clienteId, mes } of comercios) {
    const g = guardadoDe(guardados, clienteId);
    const { activo, canal, requiereAprobacion } = g.config;
    const contacto = contactos[clienteId];
    if (!activo) resultado.inactivos++;
    else if (mes === null || contacto === undefined) resultado.sinDatos++;
    else if (!puedeSimular(g, mes, canal)) resultado.yaTenian++;
    else if (requiereAprobacion || forzarAprobacion) {
      nuevos[clienteId] = agregarPendiente(g, { mes, canal, destinatario: direccion(contacto, canal), fecha, preparadoPor: por }, idEntrada(mes, canal));
      resultado.pendientes++;
    } else {
      enviar.push({ clienteId, mes, canal });
      resultado.aEnviar++;
    }
  }
  return { guardados: nuevos, enviar, resultado };
}

/** Los envíos que esperan aprobación, en el orden de la lista. */
export function pendientesDeAprobacion(comercios: readonly ComercioEnvio[], guardados: GuardadosPorComercio): PedidoEnvio[] {
  return comercios.flatMap(({ clienteId }) => guardadoDe(guardados, clienteId).historial
    .filter((e) => e.estado === 'pendiente_aprobacion')
    .map((e) => ({ clienteId, mes: e.mes, canal: e.canal })));
}

/** Pasa a "Enviado (simulado)" los pendientes indicados (los que el servidor confirmó). */
export function aprobarTodos(guardados: GuardadosPorComercio, confirmados: readonly PedidoEnvio[], fecha: FechaISO): GuardadosPorComercio {
  const nuevos: Record<string, Guardado> = { ...guardados };
  for (const { clienteId, mes, canal } of confirmados) {
    const g = nuevos[clienteId];
    if (g !== undefined) nuevos[clienteId] = aprobar(g, idEntrada(mes, canal), fecha);
  }
  return nuevos;
}

export type SolicitudArmada = { pedido: PedidoEnvio; ok: true; solicitud: SolicitudEnvio } | { pedido: PedidoEnvio; ok: false; error: string };

/**
 * Arma, uno por uno, lo que recibe cada canal de envío: el `InformeParaCliente` de ese comercio (lista blanca) y su propio
 * contacto. Cada solicitud sale solo del informe del comercio del pedido: no puede mezclar datos de otro ni llevar datos internos.
 * Un pedido inválido no arma nada y queda con su error.
 */
export function armarSolicitudesDeEnvio(
  clientes: readonly InformeCliente[], pedidos: readonly PedidoEnvio[], contactos: Readonly<Record<string, Contacto>>,
): SolicitudArmada[] {
  return pedidos.map((pedido): SolicitudArmada => {
    const { clienteId, mes, canal } = pedido;
    if (typeof clienteId !== 'string' || typeof mes !== 'string' || !CANALES.includes(canal)) return { pedido, ok: false, error: 'Pedido inválido.' };
    const cliente = clientes.find((c) => c.clienteId === clienteId);
    if (cliente === undefined) return { pedido, ok: false, error: 'No encontramos ese comercio.' };
    if (!cliente.meses.some((m) => m.mes === mes)) return { pedido, ok: false, error: 'No hay datos completos de ese mes.' };
    const contacto = contactos[clienteId];
    if (contacto === undefined) return { pedido, ok: false, error: 'El comercio no tiene un destinatario.' };
    const informe = informeParaClienteDe(cliente, mes);
    return { pedido, ok: true, solicitud: { clienteId, canal, destinatario: direccion(contacto, canal), contenido: { informe }, texto: textoParaCliente(informe) } };
  });
}

/** Anota como "Enviado (simulado)" los envíos sin aprobación que el servidor confirmó. */
export function registrarEnviados(
  guardados: GuardadosPorComercio, confirmados: readonly (PedidoEnvio & { fecha: FechaISO })[], contactos: Readonly<Record<string, Contacto>>,
): GuardadosPorComercio {
  const nuevos: Record<string, Guardado> = { ...guardados };
  for (const { clienteId, mes, canal, fecha } of confirmados) {
    const contacto = contactos[clienteId];
    const g = guardadoDe(nuevos, clienteId);
    if (contacto === undefined || !puedeSimular(g, mes, canal)) continue;
    nuevos[clienteId] = agregarEnviado(g, { mes, canal, destinatario: direccion(contacto, canal), fecha }, idEntrada(mes, canal));
  }
  return nuevos;
}

/** Deja "Pendiente de aprobación" los envíos que el servidor no mandó porque el rol no puede enviar sin aprobación. */
export function registrarPendientes(
  guardados: GuardadosPorComercio, pedidos: readonly PedidoEnvio[], contactos: Readonly<Record<string, Contacto>>, fecha: FechaISO, por: Persona | null = null,
): GuardadosPorComercio {
  const nuevos: Record<string, Guardado> = { ...guardados };
  for (const { clienteId, mes, canal } of pedidos) {
    const contacto = contactos[clienteId];
    const g = guardadoDe(nuevos, clienteId);
    if (contacto === undefined || !puedeSimular(g, mes, canal)) continue;
    nuevos[clienteId] = agregarPendiente(g, { mes, canal, destinatario: direccion(contacto, canal), fecha, preparadoPor: por }, idEntrada(mes, canal));
  }
  return nuevos;
}

const RANGO_ESTADO: Record<EstadoMes, number> = { pendiente: 0, sin_enviar: 1, enviado: 2, sin_datos: 3, inactivo: 4 };

/** Lo que pide atención primero: pendientes, luego sin enviar, enviados, sin datos e inactivos. Dentro de cada grupo se respeta el orden de la lista. */
export const ordenarFilasCentral = (filas: readonly FilaCentral[]): FilaCentral[] => [...filas].sort((a, b) => RANGO_ESTADO[a.estado] - RANGO_ESTADO[b.estado]);

/** Lo que se le dice a quien simuló el envío del mes: qué pasó con cada grupo. `enviados` son los que el servidor confirmó. */
export function textoResultadoSimulacion(r: ResultadoSimulacion, enviados: number): string {
  const partes = [
    r.pendientes > 0 ? `${r.pendientes} ${r.pendientes === 1 ? 'pendiente' : 'pendientes'} de aprobación` : null,
    enviados > 0 ? `${enviados} ${enviados === 1 ? 'enviado' : 'enviados'} (simulado)` : null,
    r.aEnviar > enviados ? `${r.aEnviar - enviados} sin poder enviar` : null,
    r.yaTenian > 0 ? `${r.yaTenian} ya ${r.yaTenian === 1 ? 'tenía' : 'tenían'} el envío del mes` : null,
    r.sinDatos > 0 ? `${r.sinDatos} sin mes con datos` : null,
  ].filter((p): p is string => p !== null);
  if (partes.length === 0) return r.inactivos > 0 ? 'No hay envíos activos: activa al menos un comercio.' : 'No había nada que simular.';
  return `${partes.join(' · ')}.`;
}
