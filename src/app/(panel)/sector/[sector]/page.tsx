import Link from 'next/link';
import { notFound } from 'next/navigation';
import { carteraDeLaPeticion } from '../../../../ui/datos/carteraDeLaPeticion.ts';
import {
  etiquetaEstado, etiquetaRubro, etiquetaTipoAlerta, formatearCentavos, formatearCobertura, formatearFechaLarga, formatearVariacion,
} from '../../../../core/formato.ts';
import { etiquetaOrden, ordenDesdeTexto, siguienteOrden } from '../../../../core/rubros.ts';
import { comerciosDeSector, esSector, etiquetaSector, subrubroDesdeTexto, subrubrosDeSector } from '../../../../core/sectores.ts';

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
    <main className="pagina">
      <Link href="/" className="volver">← Inicio</Link>
      <h1>{etiquetaSector(sector)}</h1>
      <p className="corte">Corte al {formatearFechaLarga(fechaCorte)} · {comercios.length} comercios</p>
      <nav className="chips-filtro" aria-label="Filtrar por subrubro">
        <Link href={enlace(null, orden)} replace className="chip-filtro" aria-current={subrubro === null ? 'true' : undefined}>Todos</Link>
        {subrubrosDeSector(sector).map((r) => (
          <Link key={r} href={enlace(r, orden)} replace className="chip-filtro" aria-current={subrubro === r ? 'true' : undefined}>{etiquetaRubro(r)}</Link>
        ))}
      </nav>
      <div className="barra">
        <span className="orden-actual">Orden: {etiquetaOrden(orden)}</span>
        <Link href={enlace(subrubro, siguienteOrden(orden))} className="boton" replace>
          Cambiar a {etiquetaOrden(siguienteOrden(orden))}
        </Link>
      </div>
      <ul className="tarjetas">
        {comercios.map((c) => (
          <li key={c.clienteId} className="tarjeta" data-id={c.clienteId}>
            <span className="tarjeta-cabeza">
              <Link href={`/comercio/${c.clienteId}`} className="tarjeta-titulo enlace-tarjeta">{c.nombre}</Link>
              <span className={`estado estado-${c.estado}`}>{etiquetaEstado(c.estado)}</span>
            </span>
            <span className="etiqueta-subrubro">{etiquetaRubro(c.rubro)}</span>
            <dl className="datos">
              <div><dt>Ventas 30 días</dt><dd>{formatearCentavos(c.ventas30d)} <small>{formatearVariacion(c.variacion30d)}</small></dd></div>
              <div><dt>Cobertura</dt><dd>{formatearCobertura(c.cobertura)}</dd></div>
              <div><dt>Préstamo</dt><dd>{formatearCentavos(c.montoPrestamo)}</dd></div>
              <div><dt>Próximo pago</dt><dd>{c.proximoPago ? formatearFechaLarga(c.proximoPago) : 'Saldado'}</dd></div>
            </dl>
            {c.alertas.length > 0 && (
              <span className="alertas">
                {c.alertas.map((a) => (
                  <span key={a.tipo} className={`chip estado-${a.severidad}`}>{etiquetaTipoAlerta(a.tipo)}</span>
                ))}
              </span>
            )}
          </li>
        ))}
      </ul>
    </main>
  );
}
