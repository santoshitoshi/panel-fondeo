'use client';

import { useEffect } from 'react';
import { CLAVE_INGRESO_PENDIENTE } from '../../core/sonido.ts';
import { sonar } from '../sonido/sonar.ts';

/** Suena el tono de ingreso una sola vez, si la pantalla de login lo dejó marcado (D78). No pinta nada. */
export function SonidoDeIngreso(): null {
  useEffect(() => {
    try {
      if (window.sessionStorage.getItem(CLAVE_INGRESO_PENDIENTE) === null) return;
      window.sessionStorage.removeItem(CLAVE_INGRESO_PENDIENTE);
      sonar('ingreso');
    } catch {
      // Sin almacenamiento: no suena y listo.
    }
  }, []);
  return null;
}
