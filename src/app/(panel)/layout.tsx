import type { ReactNode } from 'react';
import { carteraDeLaPeticion } from '../../ui/datos/carteraDeLaPeticion.ts';
import { BarraLateral } from '../../ui/componentes/BarraLateral.tsx';
import { sesionActual } from '../../ui/sesion/sesionActual.ts';
import { SonidoDeIngreso } from '../../ui/componentes/SonidoDeIngreso.tsx';
import { SonidoDeNavegacion } from '../../ui/componentes/SonidoDeNavegacion.tsx';
import { redirect } from 'next/navigation';
import { resumirSectores } from '../../core/sectores.ts';
import { FondoGeneral } from '../../ui/componentes/FondoGeneral.tsx';
import { BandaFecha } from '../../ui/componentes/BandaFecha.tsx';

// El corte real será "ayer" (D3): se arma en cada pedido y no al compilar.
export const dynamic = 'force-dynamic';

export default async function PanelLayout({ children }: { children: ReactNode }) {
  const sesion = await sesionActual();
  if (sesion === null) redirect('/login'); // el proxy ya lo evita; acá se asegura el tipo
  const { cartera, fechaCorte, fechasHabilitadas } = await carteraDeLaPeticion();
  return (
    <div className="app">
      <BarraLateral sectores={resumirSectores(cartera)} sesion={sesion} />
      <div className="contenido">
        <FondoGeneral />
        <BandaFecha desde={fechasHabilitadas.desde} hasta={fechasHabilitadas.hasta} renderizada={fechaCorte} />
        {children}
      </div>
      <SonidoDeIngreso />
      <SonidoDeNavegacion />
    </div>
  );
}
