'use client';

import { useEffect } from 'react';
import { eventoDeToque } from '../../core/sonido.ts';
import { sonar } from '../sonido/sonar.ts';

const marcado = (e: Event): string | undefined => (e.target instanceof Element ? e.target.closest<HTMLElement>('[data-tic]')?.dataset.tic : undefined);

/**
 * "Tic" al tocar las tarjetas y filas de navegación (D80). Vive en el layout del panel, que no se desmonta al cambiar de página:
 * el audio no se corta. Suena al presionar (puntero principal o Enter), antes de navegar; el hover no suena.
 * `sonar` respeta la preferencia "Sonidos" y el mínimo de 150 ms. No pinta nada.
 */
export function SonidoDeNavegacion(): null {
  useEffect(() => {
    const alPresionar = (e: PointerEvent) => {
      if (!e.isPrimary || e.button !== 0) return;
      const evento = eventoDeToque(marcado(e));
      if (evento !== null) sonar(evento);
    };
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || e.repeat) return;
      const evento = eventoDeToque(marcado(e));
      if (evento !== null) sonar(evento);
    };
    document.addEventListener('pointerdown', alPresionar, true);
    document.addEventListener('keydown', alTeclear, true);
    return () => {
      document.removeEventListener('pointerdown', alPresionar, true);
      document.removeEventListener('keydown', alTeclear, true);
    };
  }, []);
  return null;
}
