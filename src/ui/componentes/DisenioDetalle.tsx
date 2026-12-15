'use client';

import { useCallback, useEffect, useId, useState, type KeyboardEvent, type ReactNode } from 'react';
import ReactGridLayout, { useContainerWidth, type Layout } from 'react-grid-layout';
import {
  COLUMNAS, DISENIO_PREDETERMINADO, leerDisenio, minimoDe, moverTarjeta, redimensionarTarjeta, serializarDisenio, type Disenio,
} from '../../core/disenio.ts';

const CLAVE = 'panel-fondeo:disenio-detalle';
/** Por debajo de este ancho la grilla de 12 columnas queda demasiado apretada: se apilan las tarjetas y no se edita. */
const ANCHO_MINIMO = 720;
const ALTO_FILA = 20;
const SEPARACION = 16;

export type TarjetaDetalle = { id: string; titulo: string; contenido: ReactNode };

function leerGuardado(): Disenio {
  try {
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

function desdeLayout(layout: Layout): Disenio | null {
  const texto = JSON.stringify(layout.map(({ i, x, y, w, h }) => ({ id: i, x, y, w, h })));
  const leido = leerDisenio(texto);
  return leido === DISENIO_PREDETERMINADO ? null : leido;
}

const FLECHAS: Readonly<Record<string, readonly [number, number]>> = {
  ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
};

export function DisenioDetalle({ tarjetas }: { tarjetas: readonly TarjetaDetalle[] }) {
  const [disenio, setDisenio] = useState<Disenio>(DISENIO_PREDETERMINADO);
  const [editando, setEditando] = useState(false);
  const [aviso, setAviso] = useState('');
  const { width, containerRef, mounted } = useContainerWidth();
  const ayuda = useId();
  const enGrilla = mounted && width >= ANCHO_MINIMO;

  // El servidor y el primer render usan el diseño por defecto; el guardado entra recién en el cliente.
  useEffect(() => setDisenio(leerGuardado()), []);

  const cambiar = useCallback((nuevo: Disenio) => {
    setDisenio(nuevo);
    guardar(nuevo);
  }, []);

  const alCambiarLayout = useCallback((layout: Layout) => {
    if (!editando) return;
    const nuevo = desdeLayout(layout);
    if (nuevo !== null && serializarDisenio(nuevo) !== serializarDisenio(disenio)) cambiar(nuevo);
  }, [editando, disenio, cambiar]);

  const alTeclear = (id: string, titulo: string) => (e: KeyboardEvent<HTMLButtonElement>) => {
    const flecha = FLECHAS[e.key];
    if (flecha === undefined) return;
    e.preventDefault();
    const nuevo = e.shiftKey ? redimensionarTarjeta(disenio, id, flecha[0], flecha[1]) : moverTarjeta(disenio, id, flecha[0], flecha[1]);
    if (nuevo === disenio) return;
    cambiar(nuevo);
    const t = nuevo.find((x) => x.id === id)!;
    setAviso(`${titulo}: columna ${t.x + 1}, fila ${t.y + 1}, ${t.w} de ${COLUMNAS} columnas de ancho, ${t.h} filas de alto.`);
  };

  const restablecer = () => {
    borrarGuardado();
    setDisenio(DISENIO_PREDETERMINADO);
    setAviso('Diseño restablecido.');
  };

  const items = (id: string) => tarjetas.find((t) => t.id === id);
  const layout: Layout = disenio.map((t) => ({ i: t.id, x: t.x, y: t.y, w: t.w, h: t.h, minW: minimoDe(t.id).w, minH: minimoDe(t.id).h }));

  return (
    <>
      <div className="barra-diseno">
        {enGrilla && !editando && <button type="button" className="boton" onClick={() => setEditando(true)}>Editar diseño</button>}
        {enGrilla && editando && (
          <>
            <button type="button" className="boton boton-primario" onClick={() => setEditando(false)}>Listo</button>
            <button type="button" className="boton" onClick={restablecer}>Restablecer diseño</button>
            <p id={ayuda} className="barra-diseno-ayuda">
              Arrastra una tarjeta por su asa y cambia su tamaño desde la esquina. Con teclado: enfoca el asa y usa las flechas para mover, o Mayús y las flechas para cambiar el tamaño.
            </p>
          </>
        )}
        <p className="solo-lectores" role="status" aria-live="polite">{aviso}</p>
      </div>

      <div ref={containerRef} className={editando ? 'grilla grilla-editando' : 'grilla'}>
        {enGrilla ? (
          <ReactGridLayout
            width={width}
            layout={layout}
            gridConfig={{ cols: COLUMNAS, rowHeight: ALTO_FILA, margin: [SEPARACION, SEPARACION], containerPadding: [0, 0], maxRows: Infinity }}
            dragConfig={{ enabled: editando, handle: '.asa', bounded: false, threshold: 3 }}
            resizeConfig={{ enabled: editando, handles: ['se'] }}
            onLayoutChange={alCambiarLayout}
          >
            {disenio.map(({ id }) => {
              const t = items(id);
              return (
                <div key={id} className="grilla-item">
                  {editando && t !== undefined && (
                    <button type="button" className="asa" aria-label={`Mover o cambiar el tamaño de la tarjeta ${t.titulo}`} aria-describedby={ayuda} onKeyDown={alTeclear(id, t.titulo)}>
                      <span aria-hidden="true">⠿</span>
                    </button>
                  )}
                  {t?.contenido}
                </div>
              );
            })}
          </ReactGridLayout>
        ) : (
          <div className="pila">
            {tarjetas.map((t) => <div key={t.id} className="grilla-item">{t.contenido}</div>)}
          </div>
        )}
      </div>
    </>
  );
}
