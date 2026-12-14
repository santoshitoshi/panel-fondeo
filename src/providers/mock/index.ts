import type { RangoFechas } from '../../domain/types.ts';
import type { BancoProvider, ClientesProvider, Providers, VentasProvider } from '../interfaces.ts';
import { CLIENTES, DATOS, FECHA_FIN } from './datos.ts';

const enRango = (fecha: string, r: RangoFechas) => fecha >= r.desde && fecha <= r.hasta;

export const clientesMock: ClientesProvider = {
  listar: async () => structuredClone(CLIENTES),
  obtener: async (id) => structuredClone(CLIENTES.find((c) => c.id === id)),
};

export const ventasMock: VentasProvider = {
  ventas: async (clienteId, rango) =>
    DATOS.ventas.filter((v) => v.clienteId === clienteId && enRango(v.fecha, rango)).map((v) => ({ ...v })),
};

export const bancoMock: BancoProvider = {
  depositos: async (clienteId, rango) =>
    DATOS.depositos.filter((d) => d.clienteId === clienteId && enRango(d.fecha, rango)).map((d) => ({ ...d })),
};

export const providersMock: Providers = {
  clientes: clientesMock,
  ventas: ventasMock,
  banco: bancoMock,
  fechaCorte: () => FECHA_FIN,
};
