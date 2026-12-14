import type { InformeCliente } from '../../core/informe.ts';
import { promedioMovil, totalesPorCanal } from '../../core/grafico.ts';
import { GraficoVentas } from './GraficoVentas.tsx';

const VENTANA_PROMEDIO = 7;

export function Ventas({ c }: { c: InformeCliente }) {
  return (
    <section className="seccion">
      <h2>Ventas diarias <small>90 días</small></h2>
      <GraficoVentas serie={c.serie} promedio={promedioMovil(c.serie, VENTANA_PROMEDIO)} totales={totalesPorCanal(c.serie)} ventana={VENTANA_PROMEDIO} />
    </section>
  );
}
