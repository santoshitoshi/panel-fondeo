// Lo que hacen los agentes del lado del servidor (D87). No es una acción de servidor: es la lógica que las acciones llaman, con las
// dependencias inyectadas para poder probarla sin red ni Next. Todo se arma acá, con los datos del comercio y la lista blanca;
// del navegador solo llega QUÉ mensaje (`PedidoMensaje`), nunca su contenido. Quien puede aprobar lo decide el rol de la sesión.

import type { FechaISO } from '../../domain/types.ts';
import type { ConfigCobranza } from '../../core/agentes.ts';
import { armarAvisoParaCliente, avisoParaClienteDe, CONTACTO_COBRANZA_DEMO } from '../../core/avisoParaCliente.ts';
import { casosDeCobranza, esAvisoAlAnalista, evaluarCobranza, itemsDeCobranza, textoTareaAnalista, type TipoAviso } from '../../core/cobranzaPreventiva.ts';
import type { Entregado, Preparado } from '../../core/ejecucionAgentes.ts';
import type { CanalEnvio } from '../../core/envios.ts';
import { informeParaClienteDe } from '../../core/informeParaCliente.ts';
import type { InformeCartera } from '../../core/informe.ts';
import { itemPrestamista, textoParaPrestamista } from '../../core/informePrestamista.ts';
import { motivoSinPermiso, puede, type Rol } from '../../core/permisos.ts';
import type { PedidoMensaje } from '../../core/pedidoMensaje.ts';
import { accionesDeHoy, type ResumenCartera } from '../../core/resumenCartera.ts';
import type { AlmacenTextos, Destinatario, DestinoInterno, RedaccionProvider, ResultadoEnvio, SolicitudEnvio, SolicitudInterna } from '../../providers/interfaces.ts';
import { cargarCartera, destinatarioDe, destinatarioInternoDe, enviarCorreoInterno, enviarInforme, resumirCartera, almacenDeAprobados, redaccion, type CarteraCargada } from '../datos/cargarCartera.ts';
import { AVISO_SIN_REVISAR, congelarTexto, sinRevisar, textoDeCliente } from '../datos/congelarTexto.ts';
import { claveDeMensaje, type TextoMensaje } from '../../core/textoAprobado.ts';

export type Dependencias = {
  cartera: (fecha: string | null) => Promise<CarteraCargada>;
  destinatario: (clienteId: string) => Promise<Destinatario | undefined>;
  resumir: (informe: InformeCartera) => Promise<ResumenCartera>;
  destinatarioInterno: (destino: DestinoInterno) => Promise<string>;
  enviar: (solicitud: SolicitudEnvio) => Promise<ResultadoEnvio>;
  enviarInterno: (solicitud: SolicitudInterna) => Promise<ResultadoEnvio>;
  textos: AlmacenTextos;
  redaccion: RedaccionProvider;
};

export const DEPENDENCIAS_REALES: Dependencias = {
  cartera: cargarCartera, destinatario: destinatarioDe, resumir: resumirCartera, destinatarioInterno: destinatarioInternoDe,
  enviar: enviarInforme, enviarInterno: enviarCorreoInterno, textos: almacenDeAprobados(), redaccion: redaccion(),
};

export type Opciones = { config: ConfigCobranza; fecha?: string | null };
export type OpcionesPreparar = Opciones & { canales: Readonly<Record<string, CanalEnvio>> };

/** "Simular ahora" de los agentes que pasan por aprobación: arma lo que se mandaría y NO envía nada. */
export async function prepararAgente(agente: 'informe_prestamista' | 'cobranza', d: Dependencias, { config, canales, fecha }: OpcionesPreparar): Promise<Preparado> {
  const cartera = await d.cartera(fecha ?? null);
  if (agente === 'informe_prestamista') {
    const resumen = await d.resumir(cartera);
    const item = itemPrestamista(resumen);
    // Queda fijo desde ahora: aunque se apruebe sin abrirlo, sale este texto.
    const { texto: vistaPrevia } = await congelarTexto(d.textos, claveDeMensaje({ clienteId: null, fecha: item.fecha, canal: item.canal, partes: item.partes, mes: null }), () => textoParaPrestamista(resumen));
    return { fecha: cartera.fechaCorte, items: [item], avisosAlAnalista: [], vistaPrevia };
  }
  const casos = casosDeCobranza(cartera, config);
  const items = itemsDeCobranza(casos, canales);
  // Con IA el texto queda redactado desde ahora, para revisarlo antes de aprobar (D126).
  if (d.redaccion.activa()) {
    await Promise.all(items.map((i) => armarEnvio({ origenes: [i.id], clienteId: i.clienteId, fecha: i.fecha, canal: i.canal, partes: i.partes, mes: i.mes }, cartera, config, d)));
  }
  return {
    fecha: cartera.fechaCorte,
    items,
    avisosAlAnalista: casos.filter(esAvisoAlAnalista).map((c) => ({ clienteId: c.clienteId, nombre: c.nombre, texto: textoTareaAnalista(c) })),
    vistaPrevia: null,
  };
}

/** El correo del resumen diario, armado con las mismas acciones de hoy y los avisos al analista, sin entregarlo. */
export async function armarResumenDiario(d: Dependencias, { config, fecha }: Opciones): Promise<Entregado> {
  const cartera = await d.cartera(fecha ?? null);
  const acciones = accionesDeHoy(cartera);
  const avisosAlAnalista = casosDeCobranza(cartera, config).filter(esAvisoAlAnalista);
  const { asunto, cuerpo } = await d.redaccion.redactar({ para: 'analista', periodo: cartera.fechaCorte, resumen: { acciones, avisosAlAnalista, fecha: cartera.fechaCorte } });
  return { fecha: cartera.fechaCorte, acciones: acciones.length, avisosAlAnalista: avisosAlAnalista.length, asunto, cuerpo, destinatario: await d.destinatarioInterno('analista') };
}

/** El resumen diario es interno (va al correo del analista): se entrega sin pasar por la bandeja de aprobación. */
export async function entregarResumenDiario(d: Dependencias, opciones: Opciones): Promise<Entregado> {
  const r = await armarResumenDiario(d, opciones);
  await d.enviarInterno({ destino: 'analista', destinatario: r.destinatario, asunto: r.asunto, cuerpo: r.cuerpo, adjunto: null, fecha: r.fecha });
  return r;
}

export type EjemploCobranza = { paso: TipoAviso; comercio: string; asunto: string; cuerpo: string; /** La tarea interna que se suma al firme, si aplica a este caso. */ avisoAnalista: string | null };
export type VistaPreviaDeCobranza = {
  fecha: FechaISO;
  ejemplos: EjemploCobranza[];
  cantidades: Record<TipoAviso, number> & { analista: number };
};

/** "Vista previa" de la cobranza: un caso real de cada escalón con el mensaje que recibiría el cliente (lista blanca). No envía ni guarda nada. */
export async function vistaPreviaCobranza(d: Dependencias, { config, fecha }: Opciones): Promise<VistaPreviaDeCobranza> {
  const cartera = await d.cartera(fecha ?? null);
  const casos = casosDeCobranza(cartera, config);
  const uno = (['recordatorio', 'amable', 'firme'] as const).flatMap((paso) => casos.find((c) => c.paso === paso) ?? []);
  const ejemplos: EjemploCobranza[] = await Promise.all(uno.map(async (caso) => {
    const contenido = { aviso: avisoParaClienteDe(caso, CONTACTO_COBRANZA_DEMO) };
    const { asunto, cuerpo } = await d.redaccion.redactar({ para: 'cliente', destinatarioId: caso.clienteId, periodo: cartera.fechaCorte, contenido });
    return { paso: caso.paso, comercio: caso.nombre, asunto, cuerpo, avisoAnalista: esAvisoAlAnalista(caso) ? textoTareaAnalista(caso) : null };
  }));
  const orden = { firme: 0, amable: 1, recordatorio: 2 };
  ejemplos.sort((x, y) => orden[x.paso] - orden[y.paso]);
  const cuantos = (paso: TipoAviso) => casos.filter((c) => c.paso === paso).length;
  return { fecha: cartera.fechaCorte, ejemplos, cantidades: { recordatorio: cuantos('recordatorio'), amable: cuantos('amable'), firme: cuantos('firme'), analista: casos.filter(esAvisoAlAnalista).length } };
}

export type ResultadoPedido = { origenes: string[]; ok: true; fecha: FechaISO } | { origenes: string[]; ok: false; error: string };
export type ResultadoResolucion = { ok: true; resultados: ResultadoPedido[] } | { ok: false; error: string };

const AVISOS = ['recordatorio', 'amable', 'firme'] as const;

type Armado =
  | { ok: false; error: string }
  | { ok: true; destino: 'prestamista'; solicitud: SolicitudInterna; texto: TextoMensaje }
  | { ok: true; destino: 'cliente'; solicitud: SolicitudEnvio; /** Texto de IA que nadie vio todavía (D126). */ sinRevisar: boolean };

/**
 * Lo que saldría por un pedido de la bandeja, armado en el servidor. Lo usan el envío y "Ver mensaje". Con los datos de ahora se
 * comprueba que todavía aplique; el texto es el primero que se mostró o preparó para ese mensaje (D121).
 */
async function armarEnvio(p: PedidoMensaje, cartera: CarteraCargada, config: ConfigCobranza, d: Dependencias): Promise<Armado> {
  const fallo = (error: string): Armado => ({ ok: false, error });
  if (cartera.fechaCorte !== p.fecha) return fallo('No hay datos de esa fecha.');

  if (p.clienteId === null) {
    const resumen = await d.resumir(cartera);
    const { texto } = await congelarTexto(d.textos, claveDeMensaje(p), () => textoParaPrestamista(resumen));
    const { asunto, cuerpo } = texto;
    return { ok: true, destino: 'prestamista', texto, solicitud: { destino: 'prestamista', destinatario: await d.destinatarioInterno('prestamista'), asunto, cuerpo, adjunto: `resumen-cartera-${p.fecha}.pdf`, fecha: p.fecha } };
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
    if (caso === null || caso.paso !== paso) return fallo('Ese aviso de cobranza ya no aplica.');
    aviso = armarAvisoParaCliente(caso, CONTACTO_COBRANZA_DEMO);
  }
  const contenido = informe !== undefined ? { informe, ...(aviso === undefined ? {} : { aviso }) } : { aviso: aviso! };
  const congelado = await textoDeCliente(d, { clienteId: p.clienteId, canal: p.canal, partes: p.partes, mes: p.mes, fecha: p.fecha, contenido });
  return { ok: true, destino: 'cliente', sinRevisar: sinRevisar(congelado), solicitud: { clienteId: p.clienteId, canal: p.canal, destinatario: p.canal === 'email' ? contacto.email : contacto.whatsapp, contenido, texto: congelado.texto } };
}

async function enviarPedido(p: PedidoMensaje, cartera: CarteraCargada, config: ConfigCobranza, d: Dependencias): Promise<ResultadoPedido> {
  const armado = await armarEnvio(p, cartera, config, d);
  if (!armado.ok) return { origenes: p.origenes, ok: false, error: armado.error };
  if (armado.destino === 'cliente' && armado.sinRevisar) return { origenes: p.origenes, ok: false, error: AVISO_SIN_REVISAR };
  const r = armado.destino === 'cliente' ? await d.enviar(armado.solicitud) : await d.enviarInterno(armado.solicitud);
  return { origenes: p.origenes, ok: true, fecha: r.fecha };
}

export type TextoDelMensaje = { ok: true; destinatario: string; asunto: string; cuerpo: string; adjunto: string | null; origenLineas?: TextoMensaje['origenLineas']; conIA?: true } | { ok: false; error: string };

/** "Ver mensaje" de la bandeja: el texto exacto que recibiría el destinatario. No envía ni guarda nada. */
export async function textoDelMensaje(d: Dependencias, p: PedidoMensaje, { config }: Opciones): Promise<TextoDelMensaje> {
  const armado = await armarEnvio(p, await d.cartera(p.fecha), config, d);
  if (!armado.ok) return armado;
  if (armado.destino === 'prestamista') {
    const { destinatario, adjunto } = armado.solicitud;
    return { ok: true, destinatario, ...armado.texto, adjunto };
  }
  const { destinatario, texto } = armado.solicitud;
  return { ok: true, destinatario, ...texto, adjunto: null };
}

/**
 * Aprobar o rechazar mensajes de la bandeja. Solo Supervisor y Administrador (el rol de la cookie firmada, D70, D71): el Analista
 * prepara y no resuelve. Un mensaje que falla no frena a los demás. Rechazar no envía nada.
 */
export async function resolverPedidos(
  rol: Rol | null | undefined, decision: 'aprobar' | 'rechazar', pedidos: readonly PedidoMensaje[], { config }: Opciones, d: Dependencias,
): Promise<ResultadoResolucion> {
  if (!puede(rol, 'aprobar_envios')) return { ok: false, error: motivoSinPermiso('aprobar_envios') };
  if (decision === 'rechazar') {
    // Lo rechazado no queda guardado: si se vuelve a preparar, se arma de nuevo.
    for (const p of pedidos) await d.textos.borrar(claveDeMensaje(p));
    return { ok: true, resultados: pedidos.map((p) => ({ origenes: p.origenes, ok: true, fecha: p.fecha })) };
  }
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
