import Link from 'next/link';
import { cargarCartera } from '../ui/datos/cargarCartera.ts';
import { etiquetaRubro, formatearFechaLarga } from '../core/formato.ts';
import { resumirRubros } from '../core/rubros.ts';

// El corte real será "ayer" (D3): la página se arma en cada pedido y no al compilar.
export const dynamic = 'force-dynamic';

export default async function Inicio() {
  const { cartera, fechaCorte } = await cargarCartera();
  const rubros = resumirRubros(cartera);
  return (
    <main className="pagina">
      <h1>Panel de Fondeo</h1>
      <p className="corte">Corte al {formatearFechaLarga(fechaCorte)} · {cartera.length} comercios</p>
      <ul className="tarjetas">
        {rubros.map((r) => (
          <li key={r.rubro}>
            <Link href={`/rubro/${r.rubro}`} className="tarjeta">
              <span className="tarjeta-titulo">{etiquetaRubro(r.rubro)}</span>
              <span className="tarjeta-sub">{r.comercios} comercios</span>
              <span className="conteos">
                <span className="estado-riesgo">{r.riesgo} Riesgo</span>
                <span className="estado-atencion">{r.atencion} Atención</span>
                <span className="estado-ok">{r.ok} OK</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
