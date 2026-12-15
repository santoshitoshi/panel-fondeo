import Link from 'next/link';
import { notFound } from 'next/navigation';
import { carteraDeLaPeticion } from '../../../../ui/datos/carteraDeLaPeticion.ts';
import { EncabezadoSector } from '../../../../ui/componentes/KpisSector.tsx';
import { TarjetaComercio } from '../../../../ui/componentes/TarjetaComercio.tsx';
import { etiquetaRubro, formatearFechaLarga } from '../../../../core/formato.ts';
import { etiquetaOrden, ordenDesdeTexto, ORDENES } from '../../../../core/rubros.ts';
import { comerciosDeSector, esSector, kpisDeSector, subrubroDesdeTexto, subrubrosDeSector } from '../../../../core/sectores.ts';

export const dynamic = 'force-dynamic';

type Consulta = { orden?: string | string[]; subrubro?: string | string[] };
type Props = { params: Promise<{ sector: string }>; searchParams: Promise<Consulta> };

const texto = (v: string | string[] | undefined): string | null => (typeof v === 'string' ? v : null);

/** Enlace que conserva lo que no se toca: el subrubro "Todos" y el orden alfabético se omiten de la URL. */
function enlace(subrubro: string | null, orden: string): string {
  const q = new URLSearchParams();
  if (subrubro) q.set('subrubro', subrubro);
  if (orden !== 'alfabetico') q.set('orden', orden);
  const s = q.toString();
  return s ? `?${s}` : '?';
}

export default async function PaginaSector({ params, searchParams }: Props) {
  const { sector } = await params;
  if (!esSector(sector)) notFound();
  const consulta = await searchParams;
  const orden = ordenDesdeTexto(texto(consulta.orden));
  const subrubro = subrubroDesdeTexto(texto(consulta.subrubro), sector);
  const { cartera, fechaCorte } = await carteraDeLaPeticion();
  const comercios = comerciosDeSector(cartera, sector, subrubro, orden);
  return (
    <main className="pagina pagina-sector">
      <Link href="/" className="volver">← Inicio</Link>
      <EncabezadoSector sector={sector} kpis={kpisDeSector(cartera, sector)} corte={formatearFechaLarga(fechaCorte)} />
      <div className="filtros-sector">
        <nav className="chips-filtro" aria-label="Filtrar por subrubro">
          <Link href={enlace(null, orden)} replace scroll={false} className="chip-filtro" aria-current={subrubro === null ? 'true' : undefined}>Todos</Link>
          {subrubrosDeSector(sector).map((r) => (
            <Link key={r} href={enlace(subrubro === r ? null : r, orden)} replace scroll={false} className="chip-filtro" aria-current={subrubro === r ? 'true' : undefined}>{etiquetaRubro(r)}</Link>
          ))}
        </nav>
        <div className="barra-periodo">
          <span id="etiqueta-orden">Ordenar</span>
          <div className="segmentos" role="group" aria-labelledby="etiqueta-orden">
            {ORDENES.map((o) => (
              <Link key={o} href={enlace(subrubro, o)} replace scroll={false} className="segmento-boton" aria-current={o === orden ? 'true' : undefined}>{etiquetaOrden(o)}</Link>
            ))}
          </div>
        </div>
      </div>
      <ul className="tarjetas-comercio">
        {comercios.map((c) => <TarjetaComercio key={c.clienteId} fila={c} />)}
      </ul>
    </main>
  );
}
