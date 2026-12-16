'use client';

import { useEffect, useId, useRef, type KeyboardEvent } from 'react';
import { textoConfirmacion, type ResumenAprobacion } from '../../core/filtrosBandeja.ts';

type Props = { resumen: ResumenAprobacion; onConfirmar: () => void; onCancelar: () => void };

/**
 * Confirmación de la aprobación en lote (D90). `<dialog>` modal nativo: deja inerte el resto de la página (foco atrapado),
 * cierra con Escape y devuelve el foco al botón que lo abrió. El foco arranca en Cancelar.
 */
export function ConfirmarAprobacion({ resumen, onConfirmar, onCancelar }: Props) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const idTitulo = useId();
  const idDetalle = useId();
  const { titulo, destino, contenidos } = textoConfirmacion(resumen);

  useEffect(() => {
    if (dialogo.current?.open === false) dialogo.current.showModal();
  }, []);
  // Se cierra el <dialog> antes de desmontarlo: así el navegador devuelve el foco.
  const cerrar = () => dialogo.current?.close();
  // El modal nativo deja salir el Tab hacia la barra del navegador: acá da la vuelta entre los botones.
  const atraparTab = (e: KeyboardEvent<HTMLDialogElement>) => {
    if (e.key !== 'Tab') return;
    const botones = e.currentTarget.querySelectorAll('button');
    const borde = botones[e.shiftKey ? 0 : botones.length - 1];
    if (document.activeElement !== borde) return;
    e.preventDefault();
    botones[e.shiftKey ? botones.length - 1 : 0]?.focus();
  };

  return (
    <dialog ref={dialogo} className="ag-confirmar" aria-labelledby={idTitulo} aria-describedby={idDetalle} onKeyDown={atraparTab} onClose={(e) => (e.currentTarget.returnValue === 'confirmar' ? onConfirmar() : onCancelar())}>
      <h2 id={idTitulo}>{titulo}</h2>
      <div id={idDetalle}>
        <p>{destino}</p>
        <p>Contenido:</p>
        <ul>{contenidos.map((c) => <li key={c}>{c}</li>)}</ul>
        <p className="ag-confirmar-nota">El envío es simulado.</p>
      </div>
      <div className="ag-confirmar-botones">
        <button type="button" className="boton" autoFocus onClick={cerrar}>Cancelar</button>
        <button type="button" className="boton boton-primario" onClick={() => dialogo.current?.close('confirmar')}>Confirmar</button>
      </div>
    </dialog>
  );
}
