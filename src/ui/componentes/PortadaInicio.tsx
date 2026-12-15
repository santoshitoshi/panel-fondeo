import { ChipCorte } from './Cabecera.tsx';
import { IconoAgentes, IconoDestello } from './Cabecera.tsx';

/** Portada de Inicio: saludo, frase resumen y corte sobre un degradado índigo → violeta. Los botones llegan en la fase 2. */
export function PortadaInicio({ saludo, nombre, frase, corte }: { saludo: string; nombre: string; frase: string; corte: string }) {
  return (
    <header className="portada">
      <div className="portada-texto">
        <h1>{saludo}, {nombre}</h1>
        <p className="portada-frase">{frase}</p>
        <div className="chips-cabecera"><ChipCorte fecha={corte} /></div>
      </div>
      <div className="portada-acciones">
        <button type="button" className="portada-boton" disabled><IconoDestello />Informe IA<span className="portada-pronto">Pronto</span></button>
        <button type="button" className="portada-boton" disabled><IconoAgentes />Agentes<span className="portada-pronto">Pronto</span></button>
      </div>
    </header>
  );
}
