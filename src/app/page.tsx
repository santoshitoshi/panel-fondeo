import { cargarCartera } from '../ui/datos/cargarCartera.ts';
import { etiquetaEstado } from '../core/formato.ts';

// El corte real será "ayer" (D3): la página se arma en cada pedido y no al compilar.
export const dynamic = 'force-dynamic';

export default async function Page() {
  const { cartera, fechaCorte } = await cargarCartera();
  return (
    <main className="pagina">
      <h1>Cartera</h1>
      <p className="corte">Corte al {fechaCorte}</p>
      <ul className="clientes">
        {cartera.map((fila) => (
          <li key={fila.clienteId}>
            <span className="nombre">{fila.nombre}</span>
            <span className="rubro">{fila.rubro}</span>
            <span className={`estado estado-${fila.estado}`}>{etiquetaEstado(fila.estado)}</span>
          </li>
        ))}
      </ul>
    </main>
  );
}
