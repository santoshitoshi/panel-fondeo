'use client';

// Enlace de la barra lateral: marca el ítem activo según la ruta.
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

export function ItemNav({ href, children }: { href: string; children: ReactNode }) {
  const ruta = usePathname();
  const activo = href === '/' ? ruta === '/' : ruta === href || ruta.startsWith(`${href}/`);
  return (
    <Link href={href} className="item-nav" data-tic="item-barra" aria-current={activo ? 'page' : undefined}>
      {children}
    </Link>
  );
}
