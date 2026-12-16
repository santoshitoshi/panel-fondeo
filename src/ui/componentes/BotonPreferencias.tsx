'use client';

// Acceso a Preferencias desde "Mi perfil" (D116): abre el mismo panel que el menú de la barra.
import { useRef } from 'react';
import { PanelPreferencias } from './PanelPreferencias.tsx';

export function BotonPreferencias() {
  const dialogo = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" className="boton pf-boton" data-tic="perfil-preferencias" aria-haspopup="dialog" onClick={() => dialogo.current?.showModal()}>
        Abrir preferencias
      </button>
      <PanelPreferencias dialogoRef={dialogo} />
    </>
  );
}
