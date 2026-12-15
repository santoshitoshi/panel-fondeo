'use client';

// "Llamar" de la lista de candidatos (Inicio). En la demo no marca nada: solo muestra el teléfono ficticio.
import { useId, useState } from 'react';

export function BotonLlamar({ nombre, telefono }: { nombre: string; telefono: string | null }) {
  const [visible, setVisible] = useState(false);
  const idTelefono = useId();
  return (
    <span className="llamar">
      <button type="button" className="boton-llamar" aria-expanded={visible} aria-controls={idTelefono} aria-label={`Llamar a ${nombre}`} onClick={() => setVisible((v) => !v)}>
        <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6.5 3.5h3l1.5 4-2 1.5a11 11 0 0 0 6 6l1.5-2 4 1.5v3a2 2 0 0 1-2 2A16 16 0 0 1 4.5 5.5a2 2 0 0 1 2-2z" />
        </svg>
        Llamar
      </button>
      <span id={idTelefono} className="llamar-numero" hidden={!visible}>{telefono ?? 'Sin teléfono'}<small> · demostración</small></span>
    </span>
  );
}
