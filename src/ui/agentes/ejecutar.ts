// Lo que hacen los agentes del lado del servidor (D87). No es una acción de servidor: es la lógica que las acciones llaman, con las
// dependencias inyectadas para poder probarla sin red ni Next. Todo se arma acá, con los datos del comercio y la lista blanca;
// del navegador solo llega QUÉ mensaje (`PedidoMensaje`), nunca su contenido. Quien puede aprobar lo decide el rol de la sesión.

import type { FechaISO } from '../../domain/types.ts';
import type { ConfigCobranza } from '../../core/agentes.ts';
import { armarAvisoParaCliente, CONTACTO_COBRANZA_DEMO } from '../../core/avisoParaCliente.ts';
import { casosDeCobranza, esAvisoAlCliente, evaluarCobranza, itemsDeCobranza, textoTareaAnalista } from '../../core/cobranzaPreventiva.ts';
import { momentoDeFecha } from '../../core/cobranza.ts';
import type { ItemBandeja } from '../../core/bandeja.ts';
import type { CanalEnvio } from '../../core/envios.ts';
import { informeParaClienteDe } from '../../core/informeParaCliente.ts';
import type { InformeCartera } from '../../core/informe.ts';
import { itemPrestamista, textoParaPrestamista } from '../../core/informePrestamista.ts';
import { motivoSinPermiso, puede, type Rol } from '../../core/permisos.ts';
import type { PedidoMensaje } from '../../core/pedidoMensaje.ts';
import { accionesDeHoy, type ResumenCartera } from '../../core/resumenCartera.ts';
import { textoResumenDiario } from '../../core/resumenDiario.ts';
import type { Destinatario, DestinoInterno, ResultadoEnvio, SolicitudEnvio, SolicitudInterna } from '../../providers/interfaces.ts';
import { cargarCartera, destinatarioDe, destinatarioInternoDe, enviarCorreoInterno, enviarInforme, resumirCartera, type CarteraCargada } from '../datos/cargarCartera.ts';

export type Dependencias = {
  cartera: (fecha: string | null) => Promise<CarteraCargada>;
  destinatario: (clienteId: string) => Promise<Destinatario | undefined>;
  resumir: (informe: InformeCartera) => Promise<ResumenCartera>;
  destinatarioInterno: (destino: DestinoInterno) => Promise<string>;
  enviar: (solicitud: SolicitudEnvio) => Promise<ResultadoEnvio>;
  enviarInterno: (solicitud: SolicitudInterna) => Promise<ResultadoEnvio>;
};

export const DEPENDENCIAS_REALES: Dependencias = {
  cartera: cargarCartera, destinatario: destinatarioDe, resumir: resumirCartera, destinatarioInterno: destinatarioInternoDe,
  enviar: enviarInforme, enviarInterno: enviarCorreoInterno,
};

export type Opciones = { config: ConfigCobranza; fecha?: string | null };
export type OpcionesPreparar = Opciones & { canales: Readonly<Record<string, CanalEnvio>> };

export type Preparado = {
  fecha: FechaISO;
  /** Lo que queda pendiente de aprobación en la bandeja. */
  items: ItemBandeja[];
  /** Los casos que pasaron al analista: tareas internas, no mensajes. */
  avisosAlAnalista: { clienteId: string; nombre: string; texto: string }[];
  vistaPrevia: { asunto: string; cuerpo: string } | null;
};

/** "Simular ahora" de los agentes que pasan por aprobación: arma lo que se mandaría y NO envía nada. */
export async function prepararAgente(agente: 'informe_prestamista' | 'cobranza', d: Dependencias, { config, canales, fecha }: OpcionesPreparar): Promise<Preparado> {
  const cartera = await d.cartera(fecha ?? null);
  if (agente === 'informe_prestamista') {
    const resumen = await d.resumir(cartera);
    return { fecha: cartera.fechaCorte, items: [itemPrestamista(resumen)], avisosAlAnalista: [], vistaPrevia: textoParaPrestamista(resumen) };
  }
  const casos = casosDeCobranza(cartera, config);
  return {
    fecha: cartera.fechaCorte,
    items: itemsDeCobranza(casos, canales),
    avisosAlAnalista: casos.filter((c) => c.paso === 'aviso_analista').map((c) => ({ clienteId: c.clienteId, nombre: c.nombre, texto: textoTareaAnalista(c) })),
    vistaPrevia: null,
  };
}

export type Entregado = { fecha: FechaISO; acciones: number; avisosAlAnalista: number; asunto: string; cuerpo: string; destinatario: string };

/** El resumen diario es interno (va al correo del analista): se entrega sin pasar por la bandeja de aprobación. */
export async function entregarResumenDiario(d: Dependencias, { config, fecha }: Opciones): Promise<Entregado> {
  const cartera = await d.cartera(fecha ?? null);
  const acciones = accionesDeHoy(cartera);
  const avisosAlAnalista = casosDeCobranza(cartera, config).filter((c) => !esAvisoAlCliente(c));
  const { asunto, cuerpo } = textoResumenDiario({ acciones, avisosAlAnalista, fecha: cartera.fechaCorte, momento: momentoDeFecha(cartera.fechaCorte, cartera.fechasHabilitadas.hasta) });
  const destinatario = await d.destinatarioInterno('analista');
  await d.enviarInterno({ destino: 'analista', destinatario, asunto, cuerpo, adjunto: null, fecha: cartera.fechaCorte });
  return { fecha: cartera.fechaCorte, acciones: acciones.length, avisosAlAnalista: avisosAlAnalista.length, asunto, cuerpo, destinatario };
}

export type ResultadoPedido = { origenes: string[]; ok: true; fecha: FechaISO } | { origenes: string[]; ok: false; error: string };
export type ResultadoResolucion = { ok: true; resultados: ResultadoPedido[] } | { ok: false; error: string };

const AVISOS = ['recordatorio', 'amable', 'firme'] as const;

async function enviarPedido(p: PedidoMensaje, cartera: CarteraCargada, config: ConfigCobranza, d: Dependencias): Promise<ResultadoPedido> {
  const fallo = (error: string): ResultadoPedido => ({ origenes: p.origenes, ok: false, error });
  if (cartera.fechaCorte !== p.fecha) return fallo('No hay datos de esa fecha.');

  if (p.clienteId === null) {
    const resumen = await d.resumir(cartera);
    const { asunto, cuerpo } = textoParaPrestamista(resumen);
    const r = await d.enviarInterno({ destino: 'prestamista', destinatario: await d.destinatarioInterno('prestamista'), asunto, cuerpo, adjunto: `resumen-cartera-${p.fecha}.pdf`, fecha: p.fecha });
    return { origenes: p.origenes, ok: true, fecha: r.fecha };
  }

  const cliente = cartera.clientes.find((c) => c.clienteId === p.clienteId);
  if (cliente === undefined) return fallo('No encontramos ese comercio.');
  const contacto = await d.destinatario(p.clienteId);
  if (contacto === undefined) return fallo('El comercio no tiene un destinatario.');
  if (p.mes !== null && !cliente.meses.some((m) => m.mes === p.mes)) return fallo('No hay datos completos de ese mes.');
  const informe = p.mes === null ? undefined : informeParaClienteDe(cliente, p.mes);

  let aviso;
  const paso = AVISOS.find((a) => p.partes.includes(a));
  if (paso !== undefined) {
    // Se vuelve a evaluar con los datos de ahora: si el aviso ya no aplica (pagó, o cambió el escalón), no sale.
    const caso = evaluarCobranza(cliente, config);
    if (caso === null || caso.paso !== paso || !esAvisoAlCliente(caso)) return fallo('Ese aviso de cobranza ya no aplica.');
    aviso = armarAvisoParaCliente(caso, CONTACTO_COBRANZA_DEMO);
  }
  const contenido = informe !== undefined ? { informe, ...(aviso === undefined ? {} : { aviso }) } : { aviso: aviso! };
  const r = await d.enviar({ clienteId: p.clienteId, canal: p.canal, destinatario: p.canal === 'email' ? contacto.email : contacto.whatsapp, contenido });
  return { origenes: p.origenes, ok: true, fecha: r.fecha };
}

/**
 * Aprobar o rechazar mensajes de la bandeja. Solo Supervisor y Administrador (el rol de la cookie firmada, D70, D71): el Analista
 * prepara y no resuelve. Un mensaje que falla no frena a los demás. Rechazar no envía nada.
 */
export async function resolverPedidos(
  rol: Rol | null | undefined, decision: 'aprobar' | 'rechazar', pedidos: readonly PedidoMensaje[], { config }: Opciones, d: Dependencias,
): Promise<ResultadoResolucion> {
  if (!puede(rol, 'aprobar_envios')) return { ok: false, error: motivoSinPermiso('aprobar_envios') };
  if (decision === 'rechazar') return { ok: true, resultados: pedidos.map((p) => ({ origenes: p.origenes, ok: true, fecha: p.fecha })) };
  const carteras = new Map<string, Promise<CarteraCargada>>();
  const resultados: ResultadoPedido[] = [];
  for (const p of pedidos) {
    try {
      if (!carteras.has(p.fecha)) carteras.set(p.fecha, d.cartera(p.fecha));
      resultados.push(await enviarPedido(p, await carteras.get(p.fecha)!, config, d));
    } catch {
      resultados.push({ origenes: p.origenes, ok: false, error: 'No pudimos enviar este mensaje.' });
    }
  }
  return { ok: true, resultados };
}
