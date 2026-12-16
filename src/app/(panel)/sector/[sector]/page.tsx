import { notFound } from 'next/navigation';
import { carteraDeLaPeticion } from '../../../../ui/datos/carteraDeLaPeticion.ts';
import { EncabezadoSector } from '../../../../ui/componentes/KpisSector.tsx';
import { TarjetaComercio } from '../../../../ui/componentes/TarjetaComercio.tsx';
import { ComerciosDeSector } from '../../../../ui/componentes/ComerciosDeSector.tsx';
import { detalleKpisSector, proyeccionDeSector, saldosDeSector, tendenciaVentas } from '../../../../core/pantallaSector.ts';
import { ordenDesdeTexto } from '../../../../core/rubros.ts';
import { comerciosDeSector, esSector, kpisDeSector, subrubroDesdeTexto, subrubrosConComercios } from '../../../../core/sectores.ts';

export const dynamic = 'force-dynamic';

type Consulta = { orden?: string | string[]; subrubro?: string | string[] };
type Props = { params: Promise<{ sector: string }>; searchParams: Promise<Consulta> };

const texto = (v: string | string[] | undefined): string | null => (typeof v === 'string' ? v : null);

export default async function PaginaSector({ params, searchParams }: Props) {
  const { sector } = await params;
  if (!esSector(sector)) notFound();
  const consulta = await searchParams;
  const orden = ordenDesdeTexto(texto(consulta.orden));
  const { cartera, clientes, fechaCorte, fechasHabilitadas } = await carteraDeLaPeticion();
  const ventas = new Map(clientes.map((c) => [c.clienteId, tendenciaVentas(c.serie, c.diasDeHistoria)]));
  const chips = subrubrosConComercios(cartera, sector);
  const pedido = subrubroDesdeTexto(texto(consulta.subrubro), sector);
  const subrubro = pedido !== null && chips.includes(pedido) ? pedido : null; // un subrubro sin comercios en la URL cae en Todos
  const comercios = comerciosDeSector(cartera, sector, subrubro, orden);
  return (
    <main className="pagina pagina-sector">
      <EncabezadoSector
        sector={sector} kpis={kpisDeSector(cartera, sector)} detalle={detalleKpisSector(cartera, sector)} saldos={saldosDeSector(clientes, sector, fechaCorte)}
        proyeccion={proyeccionDeSector(clientes, sector)}
        fechas={{ fecha: fechaCorte, ...fechasHabilitadas }}
      />
      <ComerciosDeSector
        chips={chips} subrubro={subrubro} orden={orden}
        comercios={comercios.map((c) => ({ id: c.clienteId, nombre: c.nombre, tarjeta: <TarjetaComercio key={c.clienteId} fila={c} ventas={ventas.get(c.clienteId) ?? []} /> }))}
      />
    </main>
  );
}
