'use client';

// Barra de herramientas y lista de la pantalla de Sector (D97). La búsqueda filtra en el navegador y vive en ?q=;
// los chips de subrubro y el orden son enlaces que la conservan.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useSearchParams } from 'next/navigation';
import type { Rubro } from '../../domain/types.ts';
import { etiquetaRubro } from '../../core/formato.ts';
import { coincideNombre, consultaSector, leerBusqueda } from '../../core/pantallaSector.ts';
import { etiquetaOrden, ORDENES, type OrdenComercios } from '../../core/rubros.ts';
import { Enlace } from './Enlace.tsx';
import { Trazos } from './Casilla.tsx';

type Props = {
  chips: readonly Rubro[];
  subrubro: Rubro | null;
  orden: OrdenComercios;
  /** Las tarjetas ya armadas en el servidor, en el orden elegido. */
  comercios: readonly { id: string; nombre: string; tarjeta: ReactNode }[];
};

const enLaUrl = () => leerBusqueda(new URLSearchParams(window.location.search).get('q'));

export function ComerciosDeSector({ chips, subrubro, orden, comercios }: Props) {
  const consulta = useSearchParams();
  const [q, setQ] = useState(() => leerBusqueda(consulta.get('q')));
  const escrito = useRef(q);
  const campo = useRef<HTMLInputElement>(null);

  // La URL puede cambiar sin que se escriba (la barra lateral, por ejemplo): el campo la sigue.
  useEffect(() => {
    const actual = enLaUrl();
    if (actual !== escrito.current) {
      escrito.current = actual;
      setQ(actual);
    }
  }, [consulta]);

  const buscar = (texto: string) => {
    const nuevo = leerBusqueda(texto);
    escrito.current = nuevo;
    setQ(nuevo);
    const url = new URL(window.location.href);
    if (nuevo === '') url.searchParams.delete('q');
    else url.searchParams.set('q', nuevo);
    window.history.replaceState(null, '', url);
  };

  const visibles = comercios.filter((c) => coincideNombre(c.nombre, q));
  const enlace = (s: Rubro | null, o: OrdenComercios) => consultaSector({ subrubro: s, orden: o, q });

  return (
    <>
      <div className="sx-barra">
        <nav className="chips-filtro" aria-label="Filtrar por subrubro">
          <Enlace href={enlace(null, orden)} replace scroll={false} className="chip-filtro" aria-current={subrubro === null ? 'true' : undefined}>Todos</Enlace>
          {chips.map((r) => (
            <Enlace key={r} href={enlace(subrubro === r ? null : r, orden)} replace scroll={false} className="chip-filtro" aria-current={subrubro === r ? 'true' : undefined}>{etiquetaRubro(r)}</Enlace>
          ))}
        </nav>
        <div className="sx-controles">
          <label className="sx-buscador">
            <span className="solo-lectores">Buscar comercio por nombre</span>
            <Trazos><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></Trazos>
            <input ref={campo} type="search" value={q} placeholder="Buscar comercio…" autoComplete="off" onChange={(e) => buscar(e.target.value)} />
          </label>
          <div className="barra-periodo">
            <span id="etiqueta-orden">Ordenar</span>
            <div className="segmentos" role="group" aria-labelledby="etiqueta-orden">
              {ORDENES.map((o) => (
                <Enlace key={o} href={enlace(subrubro, o)} replace scroll={false} className="segmento-boton" aria-current={o === orden ? 'true' : undefined}>{etiquetaOrden(o)}</Enlace>
              ))}
            </div>
          </div>
        </div>
      </div>
      <p className="solo-lectores" role="status">{q === '' ? '' : `${visibles.length} ${visibles.length === 1 ? 'comercio encontrado' : 'comercios encontrados'}`}</p>
      {visibles.length === 0 ? (
        <div className="sx-vacio">
          <p><strong>Ningún comercio coincide con “{q.trim()}”.</strong></p>
          <p>{subrubro === null ? 'Revisa cómo está escrito el nombre.' : `Estás viendo solo ${etiquetaRubro(subrubro)}. Prueba en “Todos”.`}</p>
          <button type="button" className="boton" onClick={() => { buscar(''); campo.current?.focus(); }}>Limpiar búsqueda</button>
        </div>
      ) : (
        <ul className="tarjetas-comercio">{visibles.map((c) => c.tarjeta)}</ul>
      )}
    </>
  );
}
