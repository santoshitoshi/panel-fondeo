'use client';

// El almacén de la sección "Agentes" en localStorage (D87): se lee después de hidratar (el servidor no lo tiene y el primer render
// tiene que ser igual en los dos lados) y se guarda cada cambio. Siempre con try/catch: si el navegador no deja guardar, la
// configuración vale hasta cerrar la página y se avisa.
import { useCallback, useEffect, useRef, useState } from 'react';
import { ALMACEN_VACIO, CLAVE_ALMACEN, leerAlmacen, serializarAlmacen, type AlmacenAgentes } from '../../core/almacenAgentes.ts';

export function useAlmacenAgentes() {
  const [almacen, setAlmacen] = useState<AlmacenAgentes>(ALMACEN_VACIO);
  const [cargado, setCargado] = useState(false);
  const [sinAlmacenamiento, setSinAlmacenamiento] = useState(false);
  const escrito = useRef<string | null>(null);

  const leer = useCallback(() => {
    try {
      const texto = window.localStorage.getItem(CLAVE_ALMACEN);
      const leido = leerAlmacen(texto);
      escrito.current = serializarAlmacen(leido);
      setAlmacen(leido);
    } catch {
      setSinAlmacenamiento(true);
    }
    setCargado(true);
  }, []);

  useEffect(() => {
    if (!cargado) return;
    const texto = serializarAlmacen(almacen);
    if (texto === escrito.current) return;
    try {
      window.localStorage.setItem(CLAVE_ALMACEN, texto);
      escrito.current = texto;
    } catch {
      setSinAlmacenamiento(true);
    }
  }, [almacen, cargado]);

  return { almacen, setAlmacen, cargado, sinAlmacenamiento, leer };
}
