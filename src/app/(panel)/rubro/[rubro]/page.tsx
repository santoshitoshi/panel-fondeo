import { notFound, redirect } from 'next/navigation';
import { esRubro } from '../../../../core/rubros.ts';
import { sectorDeRubro } from '../../../../core/sectores.ts';

/** Ruta vieja (D54): /rubro/lavadero pasa a /sector/comercio-y-servicios filtrado por ese subrubro. */
export default async function RubroARedirigir({ params, searchParams }: { params: Promise<{ rubro: string }>; searchParams: Promise<{ fecha?: string | string[] }> }) {
  const { rubro } = await params;
  const { fecha } = await searchParams;
  if (!esRubro(rubro)) notFound();
  redirect(`/sector/${sectorDeRubro(rubro)}?subrubro=${rubro}${typeof fecha === 'string' ? `&fecha=${encodeURIComponent(fecha)}` : ''}`);
}
