'use client';

import { useEffect } from 'react';
import { eventoDeToque } from '../../core/sonido.ts';
import { pasoDeToque, type GestoDeToque, type ToquePendiente } from '../../core/toque.ts';
import { prepararAudio, sonar } from '../sonido/sonar.ts';

const marcado = (e: Event): string | undefined => (e.target instanceof Element ? e.target.closest<HTMLElement>('[data-tic]')?.dataset.tic : undefined);

/**
 * "Tic" al tocar las tarjetas y filas de navegación (D80). Vive en el layout del panel, que no se desmonta al cambiar de página:
 * el audio no se corta. Con mouse o Enter suena al presionar; en táctil, solo cuando el toque termina en un tap (`core/toque.ts`, D136).
 * El hover no suena. `sonar` respeta la preferencia "Sonidos" y el mínimo de 150 ms. No pinta nada.
 */
export function SonidoDeNavegacion(): null {
  useEffect(() => {
    let pendiente: ToquePendiente | null = null;
    const sonarMarca = (marca: string | undefined) => {
      const evento = eventoDeToque(marca);
      if (evento !== null) sonar(evento);
    };
    const paso = (gesto: GestoDeToque) => {
      const resultado = pasoDeToque(pendiente, gesto);
      pendiente = resultado.pendiente;
      sonarMarca(resultado.marca);
    };
    const alPresionar = (e: PointerEvent) => {
      if (!e.isPrimary || e.button !== 0) return;
      paso({ tipo: 'presionar', puntero: e.pointerType, x: e.clientX, y: e.clientY, marca: marcado(e) });
    };
    const alMover = (e: PointerEvent) => {
      if (e.isPrimary) paso({ tipo: 'mover', x: e.clientX, y: e.clientY });
    };
    const alSoltar = (e: PointerEvent) => {
      if (e.isPrimary) paso({ tipo: 'soltar', x: e.clientX, y: e.clientY });
    };
    const alScrollear = () => paso({ tipo: 'scroll' });
    const alCancelar = () => paso({ tipo: 'cancelar' });
    const alHacerClic = () => paso({ tipo: 'clic' });
    const alTeclear = (e: KeyboardEvent) => {
      alCancelar(); // el clic que genera el teclado no es de un toque anterior
      if (e.key === 'Enter' && !e.repeat) sonarMarca(marcado(e));
    };
    const escucha = new AbortController();
    const opciones = { capture: true, passive: true, signal: escucha.signal };
    document.addEventListener('pointerdown', alPresionar, opciones);
    document.addEventListener('pointermove', alMover, opciones);
    document.addEventListener('pointerup', alSoltar, opciones);
    document.addEventListener('pointercancel', alCancelar, opciones);
    document.addEventListener('scroll', alScrollear, opciones);
    document.addEventListener('click', alHacerClic, opciones);
    document.addEventListener('keydown', alTeclear, opciones);
    document.addEventListener('visibilitychange', alCancelar, opciones);
    // Safari solo deja reanudar el audio al soltar el dedo, no al apoyarlo.
    document.addEventListener('touchend', prepararAudio, opciones);
    return () => escucha.abort();
  }, []);
  return null;
}
