// Modelo de dominio del Panel de Fondeo.
// Reglas: dinero SIEMPRE en centavos enteros (nunca float); fechas como 'YYYY-MM-DD'.

export type Centavos = number;
export type FechaISO = string; // 'YYYY-MM-DD'

export type Rubro = 'lavadero' | 'salon' | 'restaurante' | 'ganaderia';

export type Prestamo = {
  montoOtorgado: Centavos;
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
