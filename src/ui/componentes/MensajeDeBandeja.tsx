'use client';

import { useId, useState } from 'react';
import type { ConfigCobranza } from '../../core/agentes.ts';
import { ETIQUETA_CANAL } from '../../core/envios.ts';
import type { FilaBandeja } from '../../core/resolucionBandeja.ts';
import { verMensajeAhora } from '../agentes/acciones.ts';
import type { TextoDelMensaje } from '../agentes/ejecutar.ts';
import { VistaPreviaCorreo } from './VistaPreviaCorreo.tsx';

type Props = { fila: FilaBandeja; configCobranza: ConfigCobranza };

/**
 * "Ver mensaje" (D88): despliega el texto exacto que saldría. Lo arma el servidor con la misma función que envía (lista blanca) y
 * se vuelve a pedir en cada apertura, para que nunca muestre algo viejo. Va al final de la fila, así que ocupa todo su ancho.
 */
export function MensajeDeBandeja({ fila, configCobranza }: Props) {
  const id = useId();
  const [abierto, setAbierto] = useState(false);
  const [texto, setTexto] = useState<TextoDelMensaje | null>(null);

  const alternar = () => {
    if (abierto) {
      setAbierto(false);
      return;
    }
    setAbierto(true);
    setTexto(null);
    verMensajeAhora(fila.pedido, configCobranza)
      .then(setTexto)
      .catch(() => setTexto({ ok: false, error: 'No pudimos armar el mensaje. Intenta de nuevo.' }));
  };

  return (
    <>
      <button type="button" className="ag-ver" onClick={alternar} aria-expanded={abierto} aria-controls={id}>
        {abierto ? 'Ocultar mensaje' : 'Ver mensaje'}
        <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9l6 6 6-6" /></svg>
      </button>
      <div id={id} className="ag-mensaje" hidden={!abierto} aria-live="polite">
        {texto === null && <p className="ag-sin">Armando el mensaje…</p>}
        {texto !== null && !texto.ok && <p className="ia-error" role="alert">{texto.error}</p>}
        {texto !== null && texto.ok && (
          <VistaPreviaCorreo
            para={`${fila.clienteId === null ? 'Prestamista' : fila.titulo} <${texto.destinatario}> · ${fila.clienteId === null ? 'Correo interno' : ETIQUETA_CANAL[fila.canal]}`}
            asunto={texto.asunto} cuerpo={texto.cuerpo}
            pie={texto.conIA ? <p className="ag-adjunto">Texto redactado con IA</p> : texto.adjunto === null ? undefined : <p className="ag-adjunto">Adjunto: {texto.adjunto}</p>}
          />
        )}
      </div>
    </>
  );
}
