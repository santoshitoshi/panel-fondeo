import type { ReactNode } from 'react';
import { carteraDeLaPeticion } from '../../ui/datos/carteraDeLaPeticion.ts';
import { BarraLateral } from '../../ui/componentes/BarraLateral.tsx';
import { sesionActual } from '../../ui/sesion/sesionActual.ts';
import { SonidoDeIngreso } from '../../ui/componentes/SonidoDeIngreso.tsx';
import { SonidoDeNavegacion } from '../../ui/componentes/SonidoDeNavegacion.tsx';
import { redirect } from 'next/navigation';
import type { Viewport } from 'next';
import { NavegacionMovil } from '../../ui/componentes/NavegacionMovil.tsx';
import { resumirSectores, sectorDeRubro } from '../../core/sectores.ts';
import { FondoGeneral } from '../../ui/componentes/FondoGeneral.tsx';
import { BandaFecha } from '../../ui/componentes/BandaFecha.tsx';

// El corte real será "ayer" (D3): se arma en cada pedido y no al compilar.
export const dynamic = 'force-dynamic';

// El panel llega hasta los bordes del teléfono y respeta el área segura en su CSS (D130). El login queda como estaba.
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export default async function PanelLayout({ children }: { children: ReactNode }) {
  const sesion = await sesionActual();
  if (sesion === null) redirect('/login'); // el proxy ya lo evita; acá se asegura el tipo
  const { cartera, fechaCorte, fechasHabilitadas } = await carteraDeLaPeticion();
  const barra = <BarraLateral sectores={resumirSectores(cartera)} sesion={sesion} />;
  return (
    <div className="app">
      <NavegacionMovil sectorDeComercio={Object.fromEntries(cartera.map((f) => [f.clienteId, sectorDeRubro(f.rubro)]))}>{barra}</NavegacionMovil>
      {barra}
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
