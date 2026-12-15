'use client';

import { useCallback, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import ReactGridLayout, { useContainerWidth, type Layout } from 'react-grid-layout';
import type { Sector } from '../../domain/types.ts';
import { IconoDescarga, IconoGrilla, IconoParlante, IconoParlanteSilencio } from './Cabecera.tsx';
import {
  anchoMinimo, COLUMNAS, compactar, conAlturas, DISENIO_PREDETERMINADO, disenioDesdeValor, filasDeAltura, IDS_TARJETAS, leerDisenio,
  moverTarjeta, redimensionarTarjeta, serializarDisenio, type Disenio,
} from '../../core/disenio.ts';
import { CLAVE_SONIDO, serializarSonidoActivo, sonidoActivoDesdeGuardado } from '../../core/sonido.ts';
import { reproducirPop } from '../sonido/pop.ts';

const CLAVE = 'panel-fondeo:disenio-detalle:v2';
/** Clave del formato anterior (filas de alto fijo): se borra al cargar. */
const CLAVE_ANTERIOR = 'panel-fondeo:disenio-detalle';
/** Por debajo de este ancho la grilla de 12 columnas queda demasiado apretada: se apilan las tarjetas y no se edita. */
const ANCHO_MINIMO = 720;
/** Filas de 1 px: la altura de cada tarjeta es exactamente la de su contenido, sin sobrante ni scroll. */
const SEPARACION = 16;

export type TarjetaDetalle = { id: string; titulo: string; contenido: ReactNode };

function leerGuardado(): Disenio {
  try {
    window.localStorage.removeItem(CLAVE_ANTERIOR);
    return leerDisenio(window.localStorage.getItem(CLAVE));
  } catch {
    return DISENIO_PREDETERMINADO;
  }
}

function guardar(disenio: Disenio): void {
  try {
    window.localStorage.setItem(CLAVE, serializarDisenio(disenio));
  } catch {
    // Sin almacenamiento (modo privado, cuota llena): el diseño sigue valiendo en esta visita.
  }
}

function borrarGuardado(): void {
  try {
    window.localStorage.removeItem(CLAVE);
  } catch {
    // Nada que borrar.
  }
}

const FLECHAS: Readonly<Record<string, readonly [number, number]>> = {
  ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
};

/** Mide el alto del contenido de una tarjeta (el que ocupa de verdad, no el de la celda) y lo avisa cada vez que cambia. */
function Medida({ id, alMedir, children }: { id: string; alMedir: (id: string, filas: number) => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (el === null) return;
    const medir = () => alMedir(id, filasDeAltura(el.getBoundingClientRect().height, SEPARACION));
    medir();
    const observador = new ResizeObserver(medir);
    observador.observe(el);
    return () => observador.disconnect();
  }, [id, alMedir]);
  return <div ref={ref} className="medida">{children}</div>;
}

type Props = {
  tarjetas: readonly TarjetaDetalle[];
  sector: Sector;
  /** Migas, nombre y chips del comercio (armados en el servidor). */
  identidad: ReactNode;
  /** Chip de estado con su motivo. */
  estado: ReactNode;
  hrefPdf: string;
  /** Botones "Informe IA" y "Agentes" con su panel (D62). */
  accionesIA?: ReactNode;
};

export function DisenioDetalle({ tarjetas, sector, identidad, estado, hrefPdf, accionesIA }: Props) {
  const [disenio, setDisenio] = useState<Disenio>(DISENIO_PREDETERMINADO);
  const [alturas, setAlturas] = useState<Readonly<Record<string, number>>>({});
  const [editando, setEditando] = useState(false);
  const [cliente, setCliente] = useState(false);
  const [aviso, setAviso] = useState('');
  const [sonido, setSonido] = useState(true);
  const sonidoRef = useRef(true); // los callbacks de la grilla leen el valor vigente sin recrearse
  const { width, containerRef } = useContainerWidth();
  const ayuda = useId();

  // El servidor y el primer render apilan las tarjetas con su altura natural; el guardado y la grilla entran ya en el cliente.
  useEffect(() => {
    setDisenio(leerGuardado());
    try {
      const activo = sonidoActivoDesdeGuardado(window.localStorage.getItem(CLAVE_SONIDO));
      sonidoRef.current = activo;
      setSonido(activo);
    } catch {
      // Sin almacenamiento: queda el valor por defecto (activado).
    }
    setCliente(true);
  }, []);

  const enGrilla = cliente && width >= ANCHO_MINIMO;
  const medido = IDS_TARJETAS.every((id) => alturas[id] !== undefined);
  const efectivo = useMemo(() => compactar(conAlturas(disenio, alturas)), [disenio, alturas]);

  const medir = useCallback((id: string, filas: number) => {
    setAlturas((previas) => (previas[id] === filas ? previas : { ...previas, [id]: filas }));
  }, []);

  const cambiar = useCallback((nuevo: Disenio) => {
    setDisenio(nuevo);
    guardar(nuevo);
  }, []);

  // Solo se guarda lo que hace el usuario (al soltar), no los reacomodos por medir o restablecer.
  const sonar = useCallback((tipo: Parameters<typeof reproducirPop>[0]) => {
    if (sonidoRef.current) reproducirPop(tipo);
  }, []);

  const alternarSonido = () => {
    const activo = !sonidoRef.current;
    sonidoRef.current = activo;
    setSonido(activo);
    try {
      window.localStorage.setItem(CLAVE_SONIDO, serializarSonidoActivo(activo));
    } catch {
      // La preferencia vale en esta visita aunque no se pueda guardar.
    }
    if (activo) reproducirPop('corto'); // confirma que volvió el sonido; y crea el AudioContext con este gesto
  };

  const entrarEnEdicion = () => {
    setEditando(true);
    sonar('subida');
  };

  const salirDeEdicion = () => {
    setEditando(false);
    sonar('bajada');
  };

  // Solo se guarda lo que hace el usuario (al soltar), no los reacomodos por medir o restablecer. El pop suena al soltar, nunca durante el arrastre.
  const alSoltar = useCallback((layout: Layout) => {
    sonar('corto');
    const nuevo = disenioDesdeValor(layout.map(({ i, x, y, w, h }) => ({ id: i, x, y, w, h })));
    if (nuevo !== null && serializarDisenio(nuevo) !== serializarDisenio(disenio)) cambiar(nuevo);
  }, [disenio, cambiar, sonar]);

  const alTeclear = (id: string, titulo: string) => (e: KeyboardEvent<HTMLButtonElement>) => {
    const flecha = FLECHAS[e.key];
    if (flecha === undefined) return;
    e.preventDefault();
    // Con Mayús las flechas izquierda y derecha cambian el ancho; la altura la decide el contenido.
    const nuevo = e.shiftKey ? redimensionarTarjeta(efectivo, id, flecha[0]) : moverTarjeta(efectivo, id, flecha[0], flecha[1]);
    if (serializarDisenio(nuevo) === serializarDisenio(efectivo)) return;
    cambiar(nuevo);
    sonar('corto'); // si llegan teclazos seguidos, pop.ts deja pasar uno cada 150 ms
    const t = compactar(nuevo).find((x) => x.id === id)!;
    setAviso(`${titulo}: columna ${t.x + 1}, ${t.w} de ${COLUMNAS} columnas de ancho.`);
  };

  const restablecer = () => {
    borrarGuardado();
    setDisenio(DISENIO_PREDETERMINADO);
    setAviso('Diseño restablecido.');
  };

  const layout: Layout = efectivo.map((t) => ({ i: t.id, x: t.x, y: t.y, w: t.w, h: t.h, minW: anchoMinimo(t.id), isResizable: editando, isDraggable: editando }));
  const titulo = (id: string) => tarjetas.find((t) => t.id === id)?.titulo ?? id;

  return (
    <>
      <header className={`banda banda-detalle sector-${sector}`}>
        <div className="banda-cuerpo">
          <div className="banda-identidad">{identidad}</div>
          <div className="banda-acciones">
            {estado}
            {accionesIA}
            <a href={hrefPdf} download className="boton boton-primario"><IconoDescarga />Descargar PDF</a>
          </div>
        </div>
      </header>
      {editando ? (
        <div className="barra-edicion" role="region" aria-label="Edición del diseño">
          <div className="barra-edicion-texto">
            <IconoGrilla />
            <p id={ayuda}>
              <strong>Estás editando el diseño: arrastra y cambia el ancho de las tarjetas.</strong>{' '}
              <span>La altura se ajusta sola al contenido. Con teclado: enfoca el asa y usa las flechas para mover, o Mayús y las flechas izquierda y derecha para cambiar el ancho.</span>
            </p>
          </div>
          <div className="barra-edicion-acciones">
            <button type="button" className="boton-fantasma" title="Silenciar sonidos" aria-label="Silenciar sonidos" aria-pressed={!sonido} onClick={alternarSonido}>{sonido ? <IconoParlante /> : <IconoParlanteSilencio />}</button>
            <button type="button" className="boton" onClick={restablecer}>Restablecer</button>
            <button type="button" className="boton boton-primario" onClick={salirDeEdicion}>Listo</button>
          </div>
        </div>
      ) : (
        !(cliente && !enGrilla) && (
          <div className="herramientas-vista">
            <button type="button" className="boton-fantasma" title="Personalizar vista" aria-label="Personalizar vista" disabled={!enGrilla} onClick={entrarEnEdicion}><IconoGrilla /></button>
          </div>
        )
      )}
      <p className="solo-lectores" role="status" aria-live="polite">{aviso}</p>

      <div ref={containerRef} className={`grilla${editando ? ' grilla-editando' : ''}${enGrilla && !medido ? ' grilla-midiendo' : ''}`}>
        {enGrilla ? (
          <ReactGridLayout
            width={width}
            layout={layout}
            gridConfig={{ cols: COLUMNAS, rowHeight: 1, margin: [SEPARACION, 0], containerPadding: [0, 0], maxRows: Infinity }}
            dragConfig={{ enabled: editando, handle: '.asa', bounded: false, threshold: 3 }}
            resizeConfig={{ enabled: editando, handles: ['e'] }}
            onDragStop={alSoltar}
            onResizeStop={alSoltar}
          >
            {efectivo.map(({ id }) => {
              const t = tarjetas.find((x) => x.id === id);
              return (
                <div key={id} className="grilla-item">
                  {editando && (
                    <button type="button" className="asa" aria-label={`Mover o cambiar el ancho de la tarjeta ${titulo(id)}`} aria-describedby={ayuda} onKeyDown={alTeclear(id, titulo(id))}>
                      <span aria-hidden="true">⠿</span>
                    </button>
                  )}
                  <Medida id={id} alMedir={medir}>{t?.contenido}</Medida>
                </div>
              );
            })}
          </ReactGridLayout>
        ) : (
          <div className="pila">
            {tarjetas.map((t) => <div key={t.id} className="grilla-item"><div className="medida">{t.contenido}</div></div>)}
          </div>
        )}
      </div>
    </>
  );
}
