'use client';

// Piezas de la barra flotante (D102): el fondo vivo y el indicador que se desliza al ítem activo. Solo decoración.
import { usePathname } from 'next/navigation';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';

/** Partículas fijas (no al azar: servidor y navegador pintan lo mismo): [izquierda %, arriba %, tamaño px, ciclo s, retraso s]. */
const PARTICULAS = [
  [12, 14, 2, 7, 0], [78, 9, 1.5, 9, 2], [46, 22, 1.5, 6, 4], [88, 31, 2, 8, 1], [23, 39, 1.5, 10, 5], [64, 47, 2, 7, 3], [9, 56, 1.5, 8, 6],
  [83, 61, 1.5, 6, 2.5], [38, 68, 2, 9, 0.5], [71, 76, 1.5, 7, 4.5], [17, 82, 2, 8, 3.5], [55, 88, 1.5, 10, 1.5], [91, 93, 2, 6, 5.5], [31, 95, 1.5, 9, 2.8],
] as const;

export function FondoVivo() {
  const [oculta, setOculta] = useState(false);
  useEffect(() => {
    const mirar = () => setOculta(document.visibilityState === 'hidden');
    mirar();
    document.addEventListener('visibilitychange', mirar);
    return () => document.removeEventListener('visibilitychange', mirar);
  }, []);
  return (
    <div className="bf-fondo" data-bf-pausa={oculta || undefined} aria-hidden="true">
      <div className="bf-foto" />
      {PARTICULAS.map(([izquierda, arriba, tamano, ciclo, retraso]) => (
        <span key={`${izquierda}-${arriba}`} className="bf-particula"
          style={{ left: `${izquierda}%`, top: `${arriba}%`, width: tamano, height: tamano, animationDuration: `${ciclo}s`, animationDelay: `-${retraso}s` }} />
      ))}
    </div>
  );
}

/**
 * Un solo marco que viaja hasta el ítem con `aria-current`. Es una transición CSS de `transform`: si se navega a mitad de camino,
 * sigue desde donde está. Solo se desliza de un ítem a otro; al aparecer o al cambiar de tamaño la barra, se coloca sin moverse.
 */
export function IndicadorActivo() {
  const ruta = usePathname();
  const marco = useRef<HTMLSpanElement>(null);
  const visible = useRef(false);
  useLayoutEffect(() => {
    const el = marco.current!;
    const lista = el.parentElement!;
    const colocar = (desliza: boolean) => {
      const activo = lista.querySelector<HTMLElement>('.bl-item[aria-current="page"]');
      el.toggleAttribute('data-bf-desliza', desliza && visible.current);
      visible.current = activo !== null;
      el.toggleAttribute('data-bf-visible', visible.current);
      lista.setAttribute('data-bf-listo', '');
      if (activo === null) return;
      el.style.width = `${activo.offsetWidth}px`;
      el.style.height = `${activo.offsetHeight}px`;
      el.style.transform = `translate(${activo.offsetLeft}px, ${activo.offsetTop}px)`;
    };
    colocar(true);
    // El observador avisa una vez al empezar a mirar: ese aviso no debe cortar el deslizamiento recién iniciado.
    let primero = true;
    const observador = new ResizeObserver(() => { if (primero) primero = false; else colocar(false); });
    observador.observe(lista);
    return () => observador.disconnect();
  }, [ruta]);
  return <span ref={marco} className="bf-indicador" aria-hidden="true" />;
}
