'use client';

import { useId, type KeyboardEvent, type RefObject } from 'react';
import { TAMANOS_LETRA, VOLUMENES } from '../../core/preferencias.ts';
import { guardarPreferencias, usePreferencias } from '../preferencias/almacen.ts';
import { sonar } from '../sonido/sonar.ts';
import { Interruptor } from './Interruptor.tsx';
import { PanelLateral } from './PanelLateral.tsx';

/** Flechas dentro de un radiogroup: mueven la selección y el foco (patrón WAI-ARIA); solo la opción marcada entra con Tab. */
function alTeclearRadios<T extends string>(e: KeyboardEvent<HTMLElement>, ids: readonly T[], actual: T, elegir: (id: T) => void): void {
  const paso = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
  if (paso === 0) return;
  e.preventDefault();
  const sig = ids[(ids.indexOf(actual) + paso + ids.length) % ids.length]!;
  elegir(sig);
  const botones = e.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]:not(:disabled)');
  botones[ids.indexOf(sig)]?.focus();
}

/** Panel "Preferencias" del menú de perfil (D78): personal, para todos los roles. Se guarda en este navegador. */
export function PanelPreferencias({ dialogoRef }: { dialogoRef: RefObject<HTMLDialogElement | null> }) {
  const p = usePreferencias();
  const id = useId();

  const elegirVolumen = (volumen: (typeof VOLUMENES)[number]['id']) => {
    guardarPreferencias({ volumen });
    sonar('switch'); // prueba el volumen recién elegido
  };

  return (
    <PanelLateral dialogoRef={dialogoRef} titulo="Preferencias" subtitulo="Solo para ti, en este navegador">
      <div className="panel-ia-cuerpo">
        <section className="envio-tarjeta" aria-labelledby={`${id}-letra`}>
          <h3 id={`${id}-letra`} className="envio-titulo">Tamaño de letra</h3>
          <div className="pref-letras" role="radiogroup" aria-labelledby={`${id}-letra`} onKeyDown={(e) => alTeclearRadios(e, TAMANOS_LETRA.map((t) => t.id), p.letra, (letra) => guardarPreferencias({ letra }))}>
            {TAMANOS_LETRA.map((t, i) => (
              <button
                key={t.id} type="button" role="radio" aria-checked={p.letra === t.id} tabIndex={p.letra === t.id ? 0 : -1} aria-label={t.etiqueta}
                className="pref-letra" onClick={() => guardarPreferencias({ letra: t.id })}
              >
                <span aria-hidden="true" className="pref-letra-a" data-tam={i}>A</span>
                <span className="pref-letra-nombre">{t.etiqueta}</span>
              </button>
            ))}
          </div>
          <small className="pref-nota">El texto base mide 15, 17 o 19 px. El PDF no cambia.</small>
        </section>

        <section className="envio-tarjeta pref-sonidos" aria-labelledby={`${id}-sonido`}>
          <h3 id={`${id}-sonido`} className="envio-titulo">Sonidos</h3>
          <div className="envio-fila">
            <div className="envio-fila-texto">
              <span id={`${id}-sonido-t`} className="envio-fila-titulo">Activar sonidos</span>
              <small id={`${id}-sonido-d`}>Avisos suaves al ingresar, enviar, descargar y en el modo edición. Incluye el botón de silencio.</small>
            </div>
            <Interruptor
              checked={p.sonido} aria-labelledby={`${id}-sonido-t`} aria-describedby={`${id}-sonido-d`}
              onChange={(sonido) => guardarPreferencias({ sonido })}
            />
          </div>
          <div className="envio-fila">
            <div className="envio-fila-texto">
              <span id={`${id}-volumen`} className="envio-fila-titulo">Volumen</span>
            </div>
            <div className="segmentos segmentos-chico pref-volumenes" role="radiogroup" aria-labelledby={`${id}-volumen`} onKeyDown={(e) => { if (p.sonido) alTeclearRadios(e, VOLUMENES.map((v) => v.id), p.volumen, elegirVolumen); }}>
              {VOLUMENES.map((v) => (
                <button
                  key={v.id} type="button" role="radio" aria-checked={p.volumen === v.id} tabIndex={p.volumen === v.id ? 0 : -1} className="pref-volumen"
                  disabled={!p.sonido} onClick={() => elegirVolumen(v.id)}
                >{v.etiqueta}</button>
              ))}
            </div>
          </div>
        </section>
      </div>
    </PanelLateral>
  );
}
