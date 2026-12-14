// La barra lateral (layout) y la página necesitan la cartera en el mismo pedido: `cache` de React la arma una sola vez por pedido.
import { cache } from 'react';
import { cargarCartera } from './cargarCartera.ts';

export const carteraDeLaPeticion = cache(cargarCartera);
