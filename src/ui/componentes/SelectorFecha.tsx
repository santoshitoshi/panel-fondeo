'use client';

// Chip "Datos al <fecha>" que abre un mini calendario para elegir la fecha de los datos (D83). Solo se pueden elegir días con datos:
// desde el primero con historia suficiente hasta el último cargado. Al elegir, la fecha va a la URL (?fecha=) y el servidor recalcula todo.
import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  celdasDelMes, conFechaEnHref, fechaHabilitada, mesAnteriorDe, mesAnteriorHabilitado, mesDeFecha, mesSiguienteDe, mesSiguienteHabilitado, moverFoco,
  type RangoDatos,
} from '../../core/fechaDatos.ts';
import { formatearFechaLarga, nombreMes } from '../../core/formato.ts';
import { sonar } from '../sonido/sonar.ts';
import { IconoCalendario } from './Cabecera.tsx';

type Props = { fecha: string; desde: string; hasta: string };

const DIAS = [['D', 'domingo'], ['L', 'lunes'], ['M', 'martes'], ['M', 'miércoles'], ['J', 'jueves'], ['V', 'viernes'], ['S', 'sábado']] as const;
const ANCHO_REM = 17.5;
const SALIDA_MS = 110;

const etiquetaDia = (fecha: string): string => {
  const [anio, mes, dia] = fecha.split('-');
  return `${Number(dia)} de ${nombreMes(`${anio}-${mes}`).split(' ')[0]} de ${anio}`;
};

export function SelectorFecha({ fecha, desde, hasta }: Props) {
  const rango: RangoDatos = { desde, hasta };
  const router = useRouter();
  const ruta = usePathname();
  const consulta = useSearchParams();
  const id = useId();
  const [estado, setEstado] = useState<'cerrado' | 'abierto' | 'cerrando'>('cerrado');
  const [mes, setMes] = useState(mesDeFecha(fecha));
  const [foco, setFoco] = useState(fecha);
  const [posicion, setPosicion] = useState({ arriba: 0, izquierda: 0, origen: '1rem 0' });
  const chip = useRef<HTMLButtonElement>(null);
  const popover = useRef<HTMLDivElement>(null);
  const pedirFoco = useRef(false);
  const abierto = estado === 'abierto';

  const cerrar = (devolverFoco: boolean) => {
    setEstado((e) => (e === 'abierto' ? 'cerrando' : e));
    if (devolverFoco) chip.current?.focus();
  };
  useEffect(() => {
    if (estado !== 'cerrando') return;
    const t = window.setTimeout(() => setEstado('cerrado'), SALIDA_MS);
    return () => window.clearTimeout(t);
  }, [estado]);

  const abrir = () => {
    const r = chip.current?.getBoundingClientRect();
    if (r !== undefined) {
      const ancho = ANCHO_REM * (parseFloat(getComputedStyle(document.documentElement).fontSize) || 15);
      const izquierda = Math.max(12, Math.min(r.left, window.innerWidth - ancho - 12));
      // El popover nace desde el chip: el origen de la escala es el centro del chip, no el del popover (D83).
      setPosicion({ arriba: r.bottom + 8, izquierda, origen: `${Math.max(0, r.left + r.width / 2 - izquierda)}px 0` });
    }
    setMes(mesDeFecha(fecha));
    setFoco(fecha);
    pedirFoco.current = true;
    setEstado('abierto');
  };

  // Foco: al abrir, en la fecha elegida; con las flechas, en el día al que se movió (aunque cambie el mes).
  useLayoutEffect(() => {
    if (!abierto || !pedirFoco.current) return;
    pedirFoco.current = false;
    popover.current?.querySelector<HTMLButtonElement>(`button[data-fecha="${foco}"]`)?.focus({ preventScroll: true });
  }, [abierto, foco, mes]);

  // Cierra al tocar fuera, al desplazar la página o al cambiar el tamaño: el popover es fijo y se despegaría del chip.
  useEffect(() => {
    if (!abierto) return;
    const fuera = (e: PointerEvent) => {
      if (e.target instanceof Node && !popover.current?.contains(e.target) && !chip.current?.contains(e.target)) cerrar(false);
    };
    const mueve = (e: Event) => {
      if (!(e.target instanceof Node) || !popover.current?.contains(e.target)) cerrar(false);
    };
    document.addEventListener('pointerdown', fuera, true);
    window.addEventListener('scroll', mueve, true);
    window.addEventListener('resize', mueve);
    return () => {
      document.removeEventListener('pointerdown', fuera, true);
      window.removeEventListener('scroll', mueve, true);
      window.removeEventListener('resize', mueve);
    };
  }, [abierto]);

  const elegir = (nueva: string) => {
    if (!fechaHabilitada(nueva, rango)) return;
    cerrar(true);
    if (nueva === fecha) return;
    sonar('fecha-elegida');
    const otros = new URLSearchParams(consulta.toString());
    otros.delete('fecha');
    const base = otros.size === 0 ? ruta : `${ruta}?${otros.toString()}`;
    router.push(conFechaEnHref(base, nueva, hasta), { scroll: false });
  };

  const alTeclear = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      cerrar(true);
      return;
    }
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const destino = moverFoco(foco, e.key, rango);
    if (destino === null) return;
    e.preventDefault();
    pedirFoco.current = true;
    setFoco(destino);
    setMes(mesDeFecha(destino));
  };

  const irAMes = (nuevo: string) => {
    setMes(nuevo);
    // El foco vuelve a un día del mes nuevo que se pueda elegir (el mismo número si existe).
    const candidato = `${nuevo}-${foco.slice(8)}`;
    const dentro = fechaHabilitada(candidato, rango) ? candidato : celdasDelMes(nuevo, rango).flat().find((c) => c?.habilitada)?.fecha;
    if (dentro !== undefined) setFoco(dentro);
  };

  const semanas = celdasDelMes(mes, rango);
  const idTitulo = `${id}-titulo`;
  return (
    <>
      <button
        ref={chip} type="button" className="chip-dato fd-chip" aria-haspopup="dialog" aria-expanded={abierto} aria-controls={`${id}-popover`}
        onClick={() => (abierto ? cerrar(false) : abrir())}
      >
        <IconoCalendario />Datos al {formatearFechaLarga(fecha)}
      </button>
      {estado !== 'cerrado' && (
        <div
          ref={popover} id={`${id}-popover`} role="dialog" aria-label="Elegir la fecha de los datos" className="fd-popover" data-estado={estado}
          style={{ top: posicion.arriba, left: posicion.izquierda, width: `${ANCHO_REM}rem`, transformOrigin: posicion.origen }}
          onKeyDown={alTeclear}
          onBlur={(e) => { if (e.relatedTarget instanceof Node && !popover.current?.contains(e.relatedTarget) && !chip.current?.contains(e.relatedTarget)) cerrar(false); }}
        >
          <div className="fd-encabezado">
            <button type="button" className="fd-mes-boton" aria-label="Mes anterior" disabled={!mesAnteriorHabilitado(mes, rango)} onClick={() => irAMes(mesAnteriorDe(mes))}>
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg>
            </button>
            <h2 id={idTitulo} className="fd-titulo" aria-live="polite">{nombreMes(mes)}</h2>
            <button type="button" className="fd-mes-boton" aria-label="Mes siguiente" disabled={!mesSiguienteHabilitado(mes, rango)} onClick={() => irAMes(mesSiguienteDe(mes))}>
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
            </button>
          </div>
          <table role="grid" aria-labelledby={idTitulo} className="fd-grilla">
            <thead>
              <tr>{DIAS.map(([letra, nombre]) => <th key={nombre} scope="col" abbr={nombre} aria-label={nombre}>{letra}</th>)}</tr>
            </thead>
            <tbody>
              {semanas.map((semana, i) => (
                <tr key={i}>
                  {semana.map((c, j) => (
                    <td key={j} role="gridcell" aria-selected={c !== null && c.fecha === fecha ? true : undefined}>
                      {c !== null && (
                        <button
                          type="button" className="fd-dia" data-fecha={c.fecha} disabled={!c.habilitada}
                          tabIndex={c.fecha === foco ? 0 : -1} aria-label={etiquetaDia(c.fecha)} aria-current={c.fecha === hasta ? 'date' : undefined}
                          data-elegido={c.fecha === fecha ? 'true' : undefined} onClick={() => elegir(c.fecha)}
                        >
                          {c.dia}
                        </button>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="fd-nota">Datos del {formatearFechaLarga(desde)} al {formatearFechaLarga(hasta)}. Los demás días no se pueden elegir.</p>
        </div>
      )}
    </>
  );
}
