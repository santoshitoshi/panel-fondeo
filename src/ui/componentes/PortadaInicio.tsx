import type { ComercioEnvio, Contacto } from '../../core/centralEnvios.ts';
import { CentralEnvios } from './CentralEnvios.tsx';
import { ChipCorte } from './Cabecera.tsx';
import { ResumenCarteraPanel } from './ResumenCarteraPanel.tsx';

type Props = {
  saludo: string;
  nombre: string;
  frase: string;
  /** Corte en texto largo ("13 dic 2026"). */
  corte: string;
  /** Corte ISO ("2026-12-13"), para los paneles. */
  fechaCorte: string;
  comercios: readonly ComercioEnvio[];
  contactos: Readonly<Record<string, Contacto>>;
  puedeAprobar: boolean;
};

/** Portada de Inicio: saludo, frase resumen y corte sobre un degradado índigo → violeta, y los botones "Informe IA" (resumen de la cartera) y "Agentes" (central de envíos). */
export function PortadaInicio({ saludo, nombre, frase, corte, fechaCorte, comercios, contactos, puedeAprobar }: Props) {
  return (
    <header className="portada">
      <div className="portada-texto">
        <h1>{saludo}, {nombre}</h1>
        <p className="portada-frase">{frase}</p>
        <div className="chips-cabecera"><ChipCorte fecha={corte} /></div>
      </div>
      <div className="portada-acciones">
        <ResumenCarteraPanel corte={fechaCorte} />
        <CentralEnvios comercios={comercios} contactos={contactos} fechaCorte={fechaCorte} puedeAprobar={puedeAprobar} />
      </div>
    </header>
  );
}
