import Link from 'next/link';
import { notFound } from 'next/navigation';
import { carteraDeLaPeticion } from '../../../../ui/datos/carteraDeLaPeticion.ts';
import {
  etiquetaEstado, etiquetaRubro, etiquetaTipoAlerta, formatearCentavos, formatearCobertura, formatearFechaLarga, formatearVariacion,
} from '../../../../core/formato.ts';
import { comerciosDeRubro, esRubro, etiquetaOrden, ordenDesdeTexto, siguienteOrden } from '../../../../core/rubros.ts';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ rubro: string }>; searchParams: Promise<{ orden?: string | string[] }> };

export default async function PaginaRubro({ params, searchParams }: Props) {
  const { rubro } = await params;
  if (!esRubro(rubro)) notFound();
  const { orden: ordenCrudo } = await searchParams;
  const orden = ordenDesdeTexto(typeof ordenCrudo === 'string' ? ordenCrudo : null);
  const { cartera, fechaCorte } = await carteraDeLaPeticion();
  const comercios = comerciosDeRubro(cartera, rubro, orden);
  return (
    <main className="pagina">
      <Link href="/" className="volver">← Inicio</Link>
      <h1>{etiquetaRubro(rubro)}</h1>
      <p className="corte">Corte al {formatearFechaLarga(fechaCorte)} · {comercios.length} comercios</p>
      <div className="barra">
        <span className="orden-actual">Orden: {etiquetaOrden(orden)}</span>
        <Link href={`?orden=${siguienteOrden(orden)}`} className="boton" replace>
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
