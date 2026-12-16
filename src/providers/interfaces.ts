// Contratos de las fuentes de datos externas.
// La app SOLO depende de estas interfaces. Hoy se usan los mocks de ./mock;
// para producción se agrega una implementación real (Square, Clover, Stripe, Shopify, banco)
// que cumpla el mismo contrato, sin tocar el resto del código.

import type { AnalisisMensual } from '../core/analisisDemo.ts';
import type { Mes } from '../core/analisis.ts';
import type { CanalEnvio } from '../core/envios.ts';
import type { InformeCartera, InformeCliente } from '../core/informe.ts';
import type { ResumenCartera } from '../core/resumenCartera.ts';
import type { AvisoDeCobranzaParaCliente } from '../core/avisoParaCliente.ts';
import type { InformeParaCliente } from '../core/informeParaCliente.ts';
import type { TextoMensaje } from '../core/textoAprobado.ts';
import type { EntradaResumenDiario } from '../core/resumenDiario.ts';
import type { Cliente, Deposito, FechaISO, Pago, RangoFechas, TransferenciaCripto, Venta } from '../domain/types.ts';

export interface ClientesProvider {
  listar(): Promise<Cliente[]>;
  obtener(id: string): Promise<Cliente | undefined>;
}

// Ventas de caja (POS) y web. En producción pueden ser dos APIs distintas
// combinadas detrás de este mismo contrato.
export interface VentasProvider {
  ventas(clienteId: string, rango: RangoFechas): Promise<Venta[]>;
}

export interface BancoProvider {
  depositos(clienteId: string, rango: RangoFechas): Promise<Deposito[]>;
}

// Cuotas del préstamo ya pagadas. Vienen del sistema de cobranza del prestamista, no del banco del cliente.
export interface PagosProvider {
  pagos(clienteId: string, rango: RangoFechas): Promise<Pago[]>;
}

// Transferencias cripto (stablecoins USDC/USDT) recibidas en la billetera de cada comercio (D84). Hoy: simulado.
// Fase 2: implementar este contrato SOLO del lado del servidor, con una de dos fuentes, y sin guardar claves privadas ni
// semillas (la app solo lee, nunca firma ni mueve fondos):
//   - lectura de blockchain pública: consultar un nodo o un indexador por las direcciones públicas de los comercios; o
//   - un procesador de pagos cripto: leer sus pagos por su API, con la clave de API en una variable de entorno.
// Se elige en providers/index.ts. La conciliación y las pantallas no cambian. Antes de operar con dinero real, la empresa
// debe revisar con legal/compliance la regulación aplicable, la conversión a dólares y la contabilidad.
export interface BilleteraProvider {
  transferencias(clienteId: string, rango: RangoFechas): Promise<TransferenciaCripto[]>;
}

// Redacta el análisis mensual de un comercio a partir de su informe ya armado (D62). Hoy: reglas de demostración.
// Fase 2: la API de Claude, siempre del lado del servidor (ver providers/claude/analisisClaude.ts).
export interface AnalisisProvider {
  analizarMes(informe: InformeCliente, mes: Mes): Promise<AnalisisMensual>;
  /** Resumen de toda la cartera para Inicio (D68): cómo le fue, riesgos, acciones de hoy y proyección de cobranza. */
  resumirCartera(informe: InformeCartera): Promise<ResumenCartera>;
}

/** A dónde se le manda el informe mensual al comercio. En la demostración son datos ficticios del mock. */
export type Destinatario = { contacto: string; email: string; whatsapp: string };

/**
 * Lo que se le entrega a un canal de envío para un CLIENTE: solo piezas de lista blanca, nunca el informe interno (D63, D87).
 * Un mensaje del día (máximo uno por cliente y día) lleva el informe mensual, el aviso de cobranza o los dos.
 */
export type ContenidoParaCliente =
  | { informe: InformeParaCliente; aviso?: AvisoDeCobranzaParaCliente }
  | { informe?: undefined; aviso: AvisoDeCobranzaParaCliente };
/** `texto` es lo que el canal manda, tal cual: el que se vio y se aprobó (D121). `contenido` sirve para armar adjuntos, no para redactar de nuevo. */
export type SolicitudEnvio = { clienteId: string; canal: CanalEnvio; destinatario: string; contenido: ContenidoParaCliente; texto: TextoMensaje };

/** Lo que no se puede volver a generar igual (D121): análisis redactados y textos aprobados. */
export interface AlmacenTextos {
  leer(clave: string): Promise<unknown>;
  guardar(clave: string, valor: unknown): Promise<void>;
  borrar(clave: string): Promise<void>;
}

/** Un correo interno (no sale a un cliente): el informe al prestamista o el resumen diario del analista (D87). */
export type DestinoInterno = 'prestamista' | 'analista';
export type SolicitudInterna = { destino: DestinoInterno; destinatario: string; asunto: string; cuerpo: string; /** Nombre del PDF adjunto, si lo lleva. */ adjunto: string | null; /** Fecha de los datos del envío. */ fecha: FechaISO };
export type ResultadoEnvio = { estado: 'enviado_simulado'; fecha: FechaISO };

/**
 * Lo que se le pide redactar a `RedaccionProvider` (D125), el mismo contrato para el informe mensual, la cobranza y el resumen
 * diario. A un cliente solo se le puede pedir su contenido de lista blanca; el resumen interno es solo para el analista.
 */
export type PedidoRedaccion =
  | { para: 'cliente'; destinatarioId: string; /** Mes informado o fecha de los datos. */ periodo: string; contenido: ContenidoParaCliente }
  | { para: 'analista'; periodo: FechaISO; resumen: EntradaResumenDiario };

/** Hoy: plantillas. Con PROVIDERS=claude, Claude reescribe la plantilla y, ante cualquier fallo, sale la plantilla. */
export interface RedaccionProvider {
  /** true si puede redactar con un modelo: entonces los mensajes a clientes exigen aprobación (D126). */
  activa(): boolean;
  redactar(pedido: PedidoRedaccion): Promise<TextoMensaje>;
}

// Envío del informe mensual al comercio (D63). Hoy: simulado, no sale nada de la app. Fase 2: email y WhatsApp
// reales, siempre del lado del servidor y con las claves en variables de entorno (ver providers/mock/envios.ts).
export interface EnviosProvider {
  destinatario(clienteId: string): Promise<Destinatario | undefined>;
  enviar(solicitud: SolicitudEnvio): Promise<ResultadoEnvio>;
  /** Correo interno del prestamista o del analista (D87). */
  destinatarioInterno(destino: DestinoInterno): Promise<string>;
  enviarInterno(solicitud: SolicitudInterna): Promise<ResultadoEnvio>;
}

export type Providers = {
  clientes: ClientesProvider;
  ventas: VentasProvider;
  banco: BancoProvider;
  pagos: PagosProvider;
  billetera: BilleteraProvider;
  analisis: AnalisisProvider;
  envios: EnviosProvider;
  redaccion: RedaccionProvider;
  aprobados: AlmacenTextos;
  // Último día con datos completos. La lógica de negocio la recibe por parámetro y
  // nunca usa Date.now() (D2). El mock devuelve una fecha fija; el real devolverá "ayer".
  fechaCorte(): FechaISO;
  // Primer día con datos cargados (D83). Con el último, define qué fechas se pueden elegir en el selector "Datos al".
  primerDia(): FechaISO;
};
