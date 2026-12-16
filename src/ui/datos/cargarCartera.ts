// Único lugar de la UI que conoce los providers. Corre del lado del servidor (D24): las claves de
// las APIs reales de la fase 2 viven acá y el navegador solo recibe el informe ya armado.
// El núcleo no hace I/O (D23): esta función carga los datos y se los pasa.

import type { RangoFechas } from '../../domain/types.ts';
import { sumarDias } from '../../domain/fechas.ts';
import { fechaDesdeConsulta, fechasHabilitadas, type RangoDatos } from '../../core/fechaDatos.ts';
import type { Mes } from '../../core/analisis.ts';
import type { AnalisisMensual } from '../../core/analisisDemo.ts';
import { informeCartera, type InformeCartera, type InformeCliente } from '../../core/informe.ts';
import type { ResumenCartera } from '../../core/resumenCartera.ts';
import type { DatosCliente } from '../../core/datos.ts';
import { crearProviders } from '../../providers/index.ts';
import type { AlmacenTextos, Destinatario, DestinoInterno, RedaccionProvider, ResultadoEnvio, SolicitudEnvio, SolicitudInterna } from '../../providers/interfaces.ts';

/** Historia que se carga por cliente: 119 días hacia atrás desde el corte; alcanza para los 70 de la caída de ventas (D21). */
const DIAS_HISTORIA = 119;

/** La cartera a una fecha, más las fechas que se pueden elegir (D83). */
export type CarteraCargada = InformeCartera & { fechasHabilitadas: RangoDatos };

/**
 * Carga la cartera a `fecha` (el valor crudo de ?fecha=, D83); sin fecha o con una inválida, al último día cargado. La fecha elegida
 * es el corte de todo el núcleo. Un comercio con préstamo posterior a esa fecha todavía no estaba en la cartera.
 */
export async function cargarCartera(fecha?: string | readonly string[] | null): Promise<CarteraCargada> {
  const providers = crearProviders();
  const primerDia = providers.primerDia();
  const habilitadas = fechasHabilitadas(primerDia, providers.fechaCorte());
  const hasta = fechaDesdeConsulta(fecha, habilitadas);
  // La ventana nunca empieza antes del primer dato: así "sin historia suficiente" (D21) se detecta con `rango.desde`.
  const desdeVentana = sumarDias(hasta, -DIAS_HISTORIA);
  const rango: RangoFechas = { desde: desdeVentana < primerDia ? primerDia : desdeVentana, hasta };
  const clientes = (await providers.clientes.listar()).filter((c) => c.prestamo.fechaInicio <= hasta);
  const datos: DatosCliente[] = await Promise.all(
    clientes.map(async (cliente) => {
      const [ventas, depositos, pagos, transferencias] = await Promise.all([
        providers.ventas.ventas(cliente.id, rango),
        providers.banco.depositos(cliente.id, rango),
        // El saldo necesita todos los pagos desde que se otorgó el préstamo, no solo los de la ventana de ventas.
        providers.pagos.pagos(cliente.id, { desde: cliente.prestamo.fechaInicio, hasta }),
        providers.billetera.transferencias(cliente.id, rango),
      ]);
      return { cliente, ventas, depositos, pagos, transferencias, rango };
    }),
  );
  return { ...informeCartera(datos, hasta), fechasHabilitadas: habilitadas };
}

/** Contacto ficticio del comercio para el envío mensual (D63). */
export async function destinatarioDe(clienteId: string): Promise<Destinatario | undefined> {
  return crearProviders().envios.destinatario(clienteId);
}

/** Teléfonos ficticios de contacto (D63) por comercio, para el botón "Llamar" de Inicio. Los que no tienen contacto no aparecen. */
export async function telefonosDe(clienteIds: readonly string[]): Promise<Record<string, string>> {
  const envios = crearProviders().envios;
  const pares = await Promise.all(clienteIds.map(async (id) => [id, (await envios.destinatario(id))?.whatsapp] as const));
  return Object.fromEntries(pares.flatMap(([id, telefono]) => (telefono === undefined ? [] : [[id, telefono] as const])));
}

/** Entrega el informe del cliente al canal de envío (hoy simulado, D63). Solo recibe el `InformeParaCliente`: nada interno. */
export async function enviarInforme(solicitud: SolicitudEnvio): Promise<ResultadoEnvio> {
  return crearProviders().envios.enviar(solicitud);
}

/** Dónde quedan los textos que se vieron y se pueden aprobar (D121). */
export function almacenDeAprobados(): AlmacenTextos {
  return crearProviders().aprobados;
}

/** Quién redacta los mensajes de los agentes (D125): plantillas, o Claude con PROVIDERS=claude y clave. */
export function redaccion(): RedaccionProvider {
  return crearProviders().redaccion;
}

/** Análisis mensual de un comercio, por el `AnalisisProvider` (demo, o Claude con PROVIDERS=claude); corre en el servidor. */
export async function analizarMes(informe: InformeCliente, mes: Mes): Promise<AnalisisMensual> {
  return crearProviders().analisis.analizarMes(informe, mes);
}

/** Resumen de toda la cartera para Inicio (D68). Pasa por el `AnalisisProvider` (demo, o Claude con PROVIDERS=claude); corre en el servidor. */
export async function resumirCartera(informe: InformeCartera): Promise<ResumenCartera> {
  return crearProviders().analisis.resumirCartera(informe);
}

/** Contactos ficticios (D63) de varios comercios, para la Central de envíos de Inicio (D68). Los que no tienen contacto no aparecen. */
export async function destinatariosDe(clienteIds: readonly string[]): Promise<Record<string, Destinatario>> {
  const envios = crearProviders().envios;
  const pares = await Promise.all(clienteIds.map(async (id) => [id, await envios.destinatario(id)] as const));
  return Object.fromEntries(pares.flatMap(([id, d]) => (d === undefined ? [] : [[id, d] as const])));
}

/** Correo interno ficticio del prestamista o del analista (D87). */
export async function destinatarioInternoDe(destino: DestinoInterno): Promise<string> {
  return crearProviders().envios.destinatarioInterno(destino);
}

/** Entrega un correo interno (informe al prestamista, resumen diario del analista) al canal de envío (hoy simulado, D87). */
export async function enviarCorreoInterno(solicitud: SolicitudInterna): Promise<ResultadoEnvio> {
  return crearProviders().envios.enviarInterno(solicitud);
}
