'use client';

import { useId, type ReactNode, type RefObject } from 'react';
import { IconoCerrar } from './Cabecera.tsx';

type Props = {
  /** Quien lo abre llama a `dialogoRef.current.showModal()`. */
  dialogoRef: RefObject<HTMLDialogElement | null>;
  titulo: string;
  subtitulo: string;
  /** Pestañas, cuerpo (`.panel-ia-cuerpo`) y pie (`.panel-ia-pie`). */
  children: ReactNode;
};

/**
 * Marco del panel lateral del detalle (D62, D63): `<dialog>` modal que entra desde la derecha. El `<dialog>` da gratis
 * foco atrapado, `aria-modal`, Escape y el regreso del foco al botón. Lo comparten "Informe IA" y el envío mensual.
 */
export function PanelLateral({ dialogoRef, titulo, subtitulo, children }: Props) {
  const idTitulo = useId();
  const cerrar = () => dialogoRef.current?.close();
  return (
    <dialog
      ref={dialogoRef}
      className="panel-ia"
      aria-labelledby={idTitulo}
      onClick={(e) => { if (e.target === e.currentTarget) cerrar(); }} // el diálogo no tiene padding: un clic directo en él es un clic en el fondo
    >
      <div className="panel-ia-marco">
        <header className="panel-ia-cabeza">
          <div>
            <h2 id={idTitulo}>{titulo}</h2>
            <p>{subtitulo}</p>
          </div>
          <button type="button" className="panel-ia-cerrar" onClick={cerrar} aria-label="Cerrar el panel"><IconoCerrar /></button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
