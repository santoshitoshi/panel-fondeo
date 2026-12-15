import { notFound, redirect } from 'next/navigation';
import { esRubro } from '../../../../core/rubros.ts';
import { sectorDeRubro } from '../../../../core/sectores.ts';

/** Ruta vieja (D54): /rubro/lavadero pasa a /sector/servicios filtrado por ese subrubro. */
export default async function RubroARedirigir({ params }: { params: Promise<{ rubro: string }> }) {
  const { rubro } = await params;
  if (!esRubro(rubro)) notFound();
  redirect(`/sector/${sectorDeRubro(rubro)}?subrubro=${rubro}`);
}
