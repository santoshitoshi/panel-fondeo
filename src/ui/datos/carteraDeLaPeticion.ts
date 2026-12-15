// La barra lateral (layout) y la página necesitan la cartera en el mismo pedido: `cache` de React la arma una sola vez por pedido.
// La fecha de los datos (D83) la deja el proxy en un encabezado; páginas, PDF y acciones piden la cartera por acá y ven la misma fecha.
import { cache } from 'react';
import { headers } from 'next/headers';
import { ENCABEZADO_FECHA } from '../../core/fechaDatos.ts';
import { cargarCartera } from './cargarCartera.ts';

export const carteraDeLaPeticion = cache(async () => cargarCartera((await headers()).get(ENCABEZADO_FECHA)));
