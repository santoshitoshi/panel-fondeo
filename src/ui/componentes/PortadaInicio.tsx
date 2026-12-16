import Image from 'next/image';
import logo from '../../../public/fondos/logo-b2b-fondo-oscuro.png';
import type { ComercioEnvio, Contacto } from '../../core/centralEnvios.ts';
import type { Persona } from '../../core/actividad.ts';
import { BandaMarca } from './BandaMarca.tsx';
import { CentralEnvios } from './CentralEnvios.tsx';
import { SelectorFecha } from './SelectorFecha.tsx';
import { momentoDeFecha } from '../../core/cobranza.ts';
import type { FechasDeDatos } from '../../core/fechaDatos.ts';
import { ResumenCarteraPanel } from './ResumenCarteraPanel.tsx';

type Props = {
  saludo: string;
  nombre: string;
  frase: string;
  /** Fecha de los datos y las fechas que se pueden elegir (D83). */
  fechas: FechasDeDatos;
  comercios: readonly ComercioEnvio[];
  contactos: Readonly<Record<string, Contacto>>;
  puedeAprobar: boolean;
  aprobacionObligatoria: boolean;
  persona?: Persona | null | undefined;
};

/** Portada de Inicio: saludo, frase resumen y corte sobre el banner de la marca (D92), con el logo, y los botones "Informe IA" (resumen de la cartera) y "Agentes" (central de envíos). */
export function PortadaInicio({ saludo, nombre, frase, fechas, comercios, contactos, puedeAprobar, aprobacionObligatoria, persona }: Props) {
  return (
    <BandaMarca className="portada">
      <div className="portada-texto b2b-encabezado">
        <Image src={logo} alt="B2B" className="b2b-logo-portada" priority />
        <span className="b2b-separador" aria-hidden="true" />
        <div className="b2b-saludo">
          <h1>{saludo}, {nombre}</h1>
          <p className="portada-frase">{frase}</p>
          <div className="chips-cabecera"><SelectorFecha fecha={fechas.fecha} desde={fechas.desde} hasta={fechas.hasta} /></div>
        </div>
      </div>
      <div className="portada-acciones">
        <ResumenCarteraPanel corte={fechas.fecha} momento={momentoDeFecha(fechas.fecha, fechas.hasta)} />
        <CentralEnvios comercios={comercios} contactos={contactos} fechaCorte={fechas.fecha} puedeAprobar={puedeAprobar} aprobacionObligatoria={aprobacionObligatoria} persona={persona} />
      </div>
    </BandaMarca>
  );
}
