'use client';

// Celular (D130): barra superior compacta y la barra lateral dentro de un <dialog> que entra desde la izquierda.
// El <dialog> modal da gratis fondo inerte, Escape y el regreso del foco al botón. En escritorio las dos piezas no existen (CSS).
import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode, type SyntheticEvent } from 'react';
import { usePathname } from 'next/navigation';
import Image from 'next/image';
import logo from '../../../public/fondos/logo-b2b-fondo-oscuro.png';
import type { Sector } from '../../domain/types.ts';
import { tituloDeSeccion } from '../../core/navegacion.ts';
import { Enlace } from './Enlace.tsx';
import { IconoCerrar } from './Cabecera.tsx';

const ENFOCABLES = 'a[href], button:not([disabled])';

export function NavegacionMovil({ sectorDeComercio, children }: { sectorDeComercio: Readonly<Record<string, Sector>>; children: ReactNode }) {
  const ruta = usePathname();
  const cajon = useRef<HTMLDialogElement>(null);
  const [abierto, setAbierto] = useState(false);
  const cerrar = () => cajon.current?.close();

  useEffect(() => { cerrar(); }, [ruta]);
  // Si la pantalla se ensancha con el menú abierto, el cajón deja de existir: se cierra para no dejar la página inerte.
  useEffect(() => {
    const ancha = window.matchMedia('(min-width: 821px)');
    ancha.addEventListener('change', cerrar);
    return () => ancha.removeEventListener('change', cerrar);
  }, []);

  const abrir = () => { cajon.current?.showModal(); setAbierto(true); };
  // Un enlace elegido cierra aunque lleve a la página donde ya estás; un toque directo en el <dialog> es un toque en el fondo.
  const alTocar = (e: MouseEvent<HTMLDialogElement>) => {
    if (e.target === e.currentTarget || (e.target as Element).closest('a[href]')) cerrar();
  };
  // "Preferencias" abre su propio diálogo encima; al cerrarlo, el menú ya cumplió y se cierra también.
  const alCerrarse = (e: SyntheticEvent<HTMLDialogElement>) => {
    if (e.target === e.currentTarget) setAbierto(false);
    else cerrar();
  };
  // El foco da la vuelta dentro del menú (sin esto Tab se va a la barra del navegador).
  const alTeclear = (e: KeyboardEvent<HTMLDialogElement>) => {
    if (e.key !== 'Tab' || (e.target as Element).closest('dialog') !== e.currentTarget) return;
    const lista = [...e.currentTarget.querySelectorAll<HTMLElement>(ENFOCABLES)].filter((el) => el.checkVisibility({ visibilityProperty: true }) && el.closest('dialog') === e.currentTarget);
    const borde = e.shiftKey ? lista[0] : lista.at(-1);
    if (document.activeElement !== borde) return;
    e.preventDefault();
    (e.shiftKey ? lista.at(-1) : lista[0])?.focus();
  };

  return (
    <>
      <header className="nm-barra">
        <Enlace href="/" className="nm-logo" aria-label="Ir a Inicio"><Image src={logo} alt="B2B" className="b2b-logo-nav" /></Enlace>
        <p className="nm-seccion">{tituloDeSeccion(ruta, sectorDeComercio)}</p>
        <button type="button" className="nm-boton" onClick={abrir} aria-haspopup="dialog" aria-expanded={abierto} aria-label="Abrir el menú">
          <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
        </button>
      </header>
      <dialog ref={cajon} className="nm-cajon" aria-label="Menú" onClick={alTocar} onClose={alCerrarse} onKeyDown={alTeclear}>
        <div className="nm-panel">
          <button type="button" className="nm-cerrar" onClick={cerrar} aria-label="Cerrar el menú"><IconoCerrar /></button>
          {children}
        </div>
      </dialog>
    </>
  );
}
