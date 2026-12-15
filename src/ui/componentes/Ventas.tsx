import type { VistaPeriodo } from '../../core/periodo.ts';
import { promedioMovil, totalesPorCanal } from '../../core/grafico.ts';
import { GraficoVentas } from './GraficoVentas.tsx';

const VENTANA_PROMEDIO = 7;

export function Ventas({ vista }: { vista: VistaPeriodo }) {
  const { serie } = vista;
  return (
    <section className="seccion">
      <h2>Ventas diarias <small>{vista.periodo} días</small></h2>
      <GraficoVentas key={vista.periodo} serie={serie} promedio={promedioMovil(serie, VENTANA_PROMEDIO)} totales={totalesPorCanal(serie)} ventana={VENTANA_PROMEDIO} />
    </section>
  );
}
