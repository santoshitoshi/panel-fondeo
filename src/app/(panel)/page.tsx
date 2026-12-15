import { carteraDeLaPeticion } from '../../ui/datos/carteraDeLaPeticion.ts';
import { TotalesInicio } from '../../ui/componentes/TotalesInicio.tsx';
import { TarjetaSector } from '../../ui/componentes/TarjetaSector.tsx';
import { formatearFechaLarga } from '../../core/formato.ts';
import { totalesCartera } from '../../core/rubros.ts';
import { resumirSectores } from '../../core/sectores.ts';

export const dynamic = 'force-dynamic';

export default async function Inicio() {
  const { cartera, fechaCorte } = await carteraDeLaPeticion();
  const sectores = resumirSectores(cartera);
  return (
    <main className="pagina pagina-inicio">
      <header className="cabecera-inicio">
        <h1>Inicio</h1>
        <span className="pastilla">Corte al {formatearFechaLarga(fechaCorte)}</span>
      </header>

      <TotalesInicio totales={totalesCartera(cartera)} />

      <div className="encabezado-sectores">
        <h2 className="subtitulo">Sectores</h2>
        <span className="pastilla">Todos los sectores · {sectores.length} categorías</span>
      </div>
      <ul className="tarjetas-rubro">
        {sectores.map((r) => <li key={r.sector}><TarjetaSector resumen={r} /></li>)}
      </ul>
    </main>
  );
}
