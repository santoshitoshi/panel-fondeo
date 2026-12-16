'use client';

// Enlace interno que conserva la fecha de los datos (?fecha=, D83) al navegar. Todo enlace de la app a otra pantalla, filtro o PDF
// pasa por acá o por `useConFecha`: así elegir una fecha no se pierde al tocar una tarjeta, la barra lateral o un selector.
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import type { ComponentProps } from 'react';
import { conFechaEnHref, esFechaReal } from '../../core/fechaDatos.ts';
import { conOrigen } from '../../core/origen.ts';

/** Devuelve una función que le pone a un href la fecha que está en la URL (si hay una). */
export function useConFecha(): (href: string) => string {
  const consulta = useSearchParams();
  const valor = consulta.get('fecha');
  const origen = consulta.get('desde');
  const fecha = valor !== null && esFechaReal(valor) ? valor : null;
  // Con una fecha en la URL siempre es una fecha elegida (la última no se escribe, ver `conFechaEnHref`): se conserva tal cual.
  return (href) => (fecha === null ? conOrigen(href, origen) : conFechaEnHref(conOrigen(href, origen), fecha, ''));
}

export function Enlace({ href, ...resto }: Omit<ComponentProps<typeof Link>, 'href'> & { href: string }) {
  const conFecha = useConFecha();
  return <Link href={conFecha(href)} {...resto} />;
}
