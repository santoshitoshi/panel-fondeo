'use client';

// Banda de arriba cuando la fecha de los datos no es la última disponible (D83): avisa y deja volver con un toque.
// Además mantiene al día lo que pinta el layout: Next no vuelve a renderizar un layout cuando cambia solo ?fecha=, así que
// si la fecha de la URL ya no es la del layout (se eligió otra, "Volver a hoy", atrás/adelante) se le pide al servidor que lo rehaga.
import { useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { conFechaEnHref, fechaDesdeConsulta } from '../../core/fechaDatos.ts';
import { formatearFechaLarga } from '../../core/formato.ts';
import { sonar } from '../sonido/sonar.ts';
import { IconoCalendario } from './Cabecera.tsx';

type Props = { desde: string; hasta: string; /** Fecha con la que el servidor armó el layout. */ renderizada: string };

export function BandaFecha({ desde, hasta, renderizada }: Props) {
  const router = useRouter();
  const ruta = usePathname();
  const consulta = useSearchParams();
  const fecha = fechaDesdeConsulta(consulta.get('fecha'), { desde, hasta });
  useEffect(() => {
    if (fecha !== renderizada) router.refresh();
  }, [fecha, renderizada, router]);
  if (fecha === hasta) return null;
  const texto = consulta.toString();
  const volver = conFechaEnHref(texto === '' ? ruta : `${ruta}?${texto}`, null, '');
  return (
    <div className="fd-banda-marco">
      <div className="fd-banda" role="status">
        <span className="fd-banda-texto"><IconoCalendario />Estás viendo la cartera al <strong>{formatearFechaLarga(fecha)}</strong></span>
        <Link href={volver} scroll={false} className="fd-banda-boton" onClick={() => sonar('fecha-elegida')}>Volver a hoy</Link>
      </div>
    </div>
  );
}
