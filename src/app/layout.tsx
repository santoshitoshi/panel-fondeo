import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { carteraDeLaPeticion } from '../ui/datos/carteraDeLaPeticion.ts';
import { BarraLateral } from '../ui/componentes/BarraLateral.tsx';
import { resumirRubros } from '../core/rubros.ts';
import './globals.css';

export const metadata: Metadata = { title: 'Panel de Fondeo' };
// El corte real será "ayer" (D3): se arma en cada pedido y no al compilar.
export const dynamic = 'force-dynamic';

export default async function RootLayout({ children }: { children: ReactNode }) {
  const { cartera } = await carteraDeLaPeticion();
  return (
    <html lang="es-PR">
      <body>
        <div className="app">
          <BarraLateral rubros={resumirRubros(cartera)} />
          <div className="contenido">{children}</div>
        </div>
      </body>
    </html>
  );
}
