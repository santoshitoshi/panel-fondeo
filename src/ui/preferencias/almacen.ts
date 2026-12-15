'use client';

// Almacén de Preferencias (D78): una sola copia en memoria, guardada en localStorage con try/catch. Solo corre en el navegador.
import { useSyncExternalStore } from 'react';
import { BASE_PX, CLAVE_PREFERENCIAS, PREFERENCIAS_INICIALES, escalaPx, leerPreferencias, serializarPreferencias, type Preferencias } from '../../core/preferencias.ts';

let actuales: Preferencias = PREFERENCIAS_INICIALES;
let cargado = false;
const oyentes = new Set<() => void>();

function cargar(): void {
  if (cargado || typeof window === 'undefined') return;
  cargado = true;
  try {
    actuales = leerPreferencias(window.localStorage.getItem(CLAVE_PREFERENCIAS));
  } catch {
    // Sin almacenamiento (modo privado, bloqueado): valen los valores por defecto en esta visita.
  }
}

export function leerActuales(): Preferencias {
  cargar();
  return actuales;
}

/** La escala va en un atributo de la raíz; el CSS (`html[data-letra]`) fija el tamaño de 1 rem. */
function aplicarEscala(): void {
  document.documentElement.dataset.letra = actuales.letra;
}

export function guardarPreferencias(parcial: Partial<Preferencias>): void {
  cargar();
  actuales = { ...actuales, ...parcial };
  aplicarEscala();
  try {
    window.localStorage.setItem(CLAVE_PREFERENCIAS, serializarPreferencias(actuales));
  } catch {
    // La preferencia vale en esta visita aunque no se pueda guardar.
  }
  oyentes.forEach((f) => f());
}

function suscribir(f: () => void): () => void {
  oyentes.add(f);
  return () => { oyentes.delete(f); };
}

/** En el servidor y en la hidratación devuelve los valores por defecto; después, los guardados. */
export function usePreferencias(): Preferencias {
  return useSyncExternalStore(suscribir, leerActuales, () => PREFERENCIAS_INICIALES);
}

/** Cuánto crece la letra respecto de Normal (1, 1,13 o 1,27). Los gráficos SVG se dibujan en píxeles reales y escalan con esto sus márgenes. */
export function useEscala(): number {
  return escalaPx(usePreferencias().letra) / BASE_PX;
}
