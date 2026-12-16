'use client';

// Menú del usuario en la barra lateral (D56). Siempre montado: así el formulario de "Cerrar sesión" se envía aunque el menú se cierre al elegirlo.
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { ETIQUETA_ROL, type Rol } from '../../core/permisos.ts';
import { usePathname } from 'next/navigation';
import { indiceDeMenu, type TeclaDeMenu } from '../../core/menu.ts';
import { salir } from '../sesion/acciones.ts';
import { Enlace } from './Enlace.tsx';
import { PanelPreferencias } from './PanelPreferencias.tsx';

const trazo = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
const TECLAS: readonly string[] = ['ArrowDown', 'ArrowUp', 'Home', 'End'];

export function MenuPerfil({ usuario, iniciales, rol }: { usuario: string; iniciales: string; rol: Rol }) {
  const ruta = usePathname();
  const etiqueta = ETIQUETA_ROL[rol];
  const [abierto, setAbierto] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);
  const disparador = useRef<HTMLButtonElement>(null);
  const idMenu = useId();
  const dialogoPreferencias = useRef<HTMLDialogElement>(null);

  const items = (): HTMLElement[] => Array.from(raiz.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []);

  // Al abrir, el foco va al primer ítem.
  useEffect(() => {
    if (abierto) items()[0]?.focus();
  }, [abierto]);

  // Tocar afuera cierra.
  useEffect(() => {
    if (!abierto) return;
    const afuera = (e: PointerEvent) => {
      if (!raiz.current?.contains(e.target as Node)) setAbierto(false);
    };
    document.addEventListener('pointerdown', afuera);
    return () => document.removeEventListener('pointerdown', afuera);
  }, [abierto]);

  const alTeclear = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!abierto) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      setAbierto(false);
      disparador.current?.focus();
    } else if (e.key === ' ' && e.target instanceof HTMLAnchorElement) {
      e.preventDefault();
      e.target.click();
    } else if (TECLAS.includes(e.key)) {
      e.preventDefault();
      const lista = items();
      lista[indiceDeMenu(lista.indexOf(document.activeElement as HTMLElement), lista.length, e.key as TeclaDeMenu)]?.focus();
    } else if (e.key === 'Tab') {
      setAbierto(false);
    }
  };

  return (
    <div className="menu-perfil" ref={raiz} onKeyDown={alTeclear} data-abierto={abierto}>
      <button ref={disparador} type="button" className="bl-usuario" data-tic="perfil-usuario" aria-haspopup="menu" aria-expanded={abierto} aria-controls={idMenu} onClick={() => setAbierto((a) => !a)}>
        <span className="bl-avatar" aria-hidden="true">{iniciales}</span>
        <span className="usuario-texto"><strong>{etiqueta}</strong><span>{usuario}</span><span className="solo-lectores">, conectado</span></span>
        <svg className="usuario-flecha" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" {...trazo} strokeWidth={2.2}><path d="M6 15l6-6 6 6" /></svg>
      </button>
      <div id={idMenu} className="menu-lista" role="menu" aria-label="Cuenta">
        <Enlace href="/perfil" role="menuitem" className="menu-item" data-tic="perfil-mi-perfil" aria-current={ruta === '/perfil' ? 'page' : undefined} onClick={() => setAbierto(false)}>
          <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" {...trazo}><circle cx="12" cy="8" r="3.5" /><path d="M5 20c0-3.6 3.1-6 7-6s7 2.4 7 6" /></svg>
          <span className="menu-texto">Mi perfil</span>
        </Enlace>
        <button type="button" role="menuitem" className="menu-item" data-tic="perfil-preferencias" onClick={() => { setAbierto(false); dialogoPreferencias.current?.showModal(); }} aria-haspopup="dialog">
          <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" {...trazo}><circle cx="12" cy="12" r="3" /><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8" /></svg>
          <span className="menu-texto">Preferencias</span>
        </button>
        <hr className="menu-separador" />
        <form action={salir}>
          <button type="submit" role="menuitem" className="menu-item menu-salir" data-tic="perfil-salir" onClick={() => setAbierto(false)}>
            <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" {...trazo}><path d="M9 4H5v16h4" /><path d="M16 8l4 4-4 4" /><path d="M20 12H9" /></svg>
            <span className="menu-texto">Cerrar sesión</span>
          </button>
        </form>
      </div>
      <PanelPreferencias dialogoRef={dialogoPreferencias} />
    </div>
  );
}
