import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pasoDeToque, UMBRAL_TAP_PX, type GestoDeToque, type ToquePendiente } from './toque.ts';
import { MIN_ENTRE_POPS_MS, puedeSonar } from './sonido.ts';

/** Corre una secuencia de gestos y devuelve las marcas que sonaron, en orden. */
function sonados(...gestos: GestoDeToque[]): string[] {
  let pendiente: ToquePendiente | null = null;
  const salida: string[] = [];
  for (const g of gestos) {
    const paso = pasoDeToque(pendiente, g);
    pendiente = paso.pendiente;
    if (paso.marca !== undefined) salida.push(paso.marca);
  }
  return salida;
}

const dedo: GestoDeToque = { tipo: 'presionar', puntero: 'touch', x: 100, y: 200, marca: 'tarjeta-sector' };
const soltar = (x = 100, y = 200): GestoDeToque => ({ tipo: 'soltar', x, y });
const clic: GestoDeToque = { tipo: 'clic' };

test('táctil: apoyar el dedo no suena; suena una sola vez al completarse el tap', () => {
  assert.deepEqual(sonados(dedo), []);
  assert.deepEqual(sonados(dedo, soltar()), []);
  assert.deepEqual(sonados(dedo, soltar(), clic), ['tarjeta-sector']);
  assert.deepEqual(sonados(dedo, soltar(), clic, clic), ['tarjeta-sector']);
});

test('táctil: un temblor de pocos píxeles sigue siendo un tap', () => {
  assert.deepEqual(sonados(dedo, { tipo: 'mover', x: 100 + UMBRAL_TAP_PX, y: 200 }, soltar(), clic), ['tarjeta-sector']);
});

test('táctil: si el dedo se movió más que el umbral no suena, aunque vuelva al punto de partida', () => {
  assert.deepEqual(sonados(dedo, { tipo: 'mover', x: 100, y: 200 - UMBRAL_TAP_PX - 1 }, soltar(), clic), []);
  assert.deepEqual(sonados(dedo, soltar(100 + 8, 200 + 8), clic), [], 'cuenta la distancia en diagonal');
});

test('táctil: si la página scrolleó o el navegador canceló el toque, no suena', () => {
  assert.deepEqual(sonados(dedo, { tipo: 'scroll' }, soltar(), clic), []);
  assert.deepEqual(sonados(dedo, { tipo: 'cancelar' }, clic), []);
});

test('el lápiz se trata como el dedo', () => {
  assert.deepEqual(sonados({ ...dedo, puntero: 'pen' }), []);
});

test('mouse: suena al presionar, como en escritorio, y el clic no lo repite', () => {
  const mouse: GestoDeToque = { ...dedo, puntero: 'mouse' };
  assert.deepEqual(sonados(mouse), ['tarjeta-sector']);
  assert.deepEqual(sonados(mouse, soltar(), clic), ['tarjeta-sector']);
});

test('un clic sin toque previo (teclado, código) no suena por acá', () => {
  assert.deepEqual(sonados(clic), []);
});

test('el mismo sonido no se repite antes de 120 ms', () => {
  assert.ok(MIN_ENTRE_POPS_MS >= 120);
  assert.equal(puedeSonar(1_000, 1_119), false);
});
