// Modelo de dominio del Panel de Fondeo.
// Reglas: dinero SIEMPRE en centavos enteros (nunca float); fechas como 'YYYY-MM-DD'.

export type Centavos = number;
export type FechaISO = string; // 'YYYY-MM-DD'

/** Grupo de subrubros (D54, D86): Agropecuario, Comercio minorista, Gastronomía, Salud, Servicios y Turismo y hospedaje. */
export type Sector = 'agropecuario' | 'minorista' | 'gastronomia' | 'salud' | 'servicios' | 'turismo';

/** Subrubro del comercio (lo que antes se llamaba rubro, D54). Su sector sale de `sectorDeRubro`. */
export type Rubro =
  | 'lavadero' | 'salon' | 'restaurante' | 'ganaderia'
  | 'colmado' | 'minimercado' | 'ferreteria' | 'ropa' | 'libreria'
  | 'farmacia' | 'clinica' | 'consultorio' | 'laboratorio' | 'optica'
  | 'hotel' | 'parador' | 'tours' | 'autos';

export type Prestamo = {
  montoOtorgado: Centavos;
  /** Capital más cargo: lo que el comercio paga en total. Sin él el saldo saldría mal (D28). */
  totalAPagar: Centavos;
  cuotaSemanal: Centavos;
  fechaInicio: FechaISO;
};

export type Cliente = {
  id: string;
  nombre: string;
  rubro: Rubro;
  prestamo: Prestamo;
};

export type Canal = 'caja' | 'web';
export type MedioPago = 'efectivo' | 'tarjeta' | 'online' | 'cripto';
/** Stablecoins en dólares que acepta la demo (simulado): 1 unidad = 1 dólar, así que el monto va en centavos de dólar. */
export type ActivoCripto = 'USDC' | 'USDT';
/** Todos los medios, en el orden en que se muestran. */
export const MEDIOS_PAGO: readonly MedioPago[] = ['efectivo', 'tarjeta', 'online', 'cripto'];

export type Venta = {
  id: string;
  clienteId: string;
  fecha: FechaISO;
  monto: Centavos;
  canal: Canal;
  medio: MedioPago;
  /** Producto o servicio de esta línea de venta (D28). */
  producto: string;
  /** Solo si `medio` es 'cripto': con qué activo se cobró. */
  activo?: ActivoCripto;
};

/** Una cuota pagada del préstamo, según el sistema de cobranza del prestamista (D28). */
export type Pago = {
  id: string;
  clienteId: string;
  fecha: FechaISO;
  monto: Centavos;
  /** Si la cuota se pagó con una transferencia cripto (simulada): el activo y el hash de la transacción. */
  cripto?: { activo: ActivoCripto; hash: string };
};

/** Transferencia recibida en la billetera del comercio por un cobro en cripto. No pasa por el banco. */
export type TransferenciaCripto = {
  id: string;
  clienteId: string;
  fecha: FechaISO;
  /** En centavos de dólar (stablecoin 1:1). */
  monto: Centavos;
  activo: ActivoCripto;
  hash: string;
};

export type Deposito = {
  id: string;
  clienteId: string;
  fecha: FechaISO;
  monto: Centavos;
  // Qué cubre el depósito: liquidación de tarjetas/online del día anterior, o efectivo semanal.
  origen: 'liquidacion_tarjetas' | 'efectivo';
};

export type RangoFechas = { desde: FechaISO; hasta: FechaISO };
