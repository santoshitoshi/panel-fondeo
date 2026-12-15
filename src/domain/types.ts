// Modelo de dominio del Panel de Fondeo.
// Reglas: dinero SIEMPRE en centavos enteros (nunca float); fechas como 'YYYY-MM-DD'.

export type Centavos = number;
export type FechaISO = string; // 'YYYY-MM-DD'

/** Grupo de subrubros: Agropecuario, Gastronomía y Servicios (D54). */
export type Sector = 'agropecuario' | 'gastronomia' | 'servicios';

/** Subrubro del comercio (lo que antes se llamaba rubro, D54). Su sector sale de `sectorDeRubro`. */
export type Rubro = 'lavadero' | 'salon' | 'restaurante' | 'ganaderia';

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
export type MedioPago = 'efectivo' | 'tarjeta' | 'online';

export type Venta = {
  id: string;
  clienteId: string;
  fecha: FechaISO;
  monto: Centavos;
  canal: Canal;
  medio: MedioPago;
  /** Producto o servicio de esta línea de venta (D28). */
  producto: string;
};

/** Una cuota pagada del préstamo, según el sistema de cobranza del prestamista (D28). */
export type Pago = {
  id: string;
  clienteId: string;
  fecha: FechaISO;
  monto: Centavos;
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
