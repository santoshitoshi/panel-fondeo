import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tituloDeSeccion } from './navegacion.ts';

const sectores = { 'c-salon': 'comercio-y-servicios' } as const;

test('D130: la barra de celular dice el nombre de la sección actual', () => {
  for (const [ruta, titulo] of [
    ['/', 'Inicio'], ['/agentes', 'Agentes'], ['/perfil', 'Mi perfil'],
    ['/sector/turismo', 'Turismo y hospedaje'], ['/comercio/c-salon', 'Comercio y servicios'],
  ]) assert.equal(tituloDeSeccion(ruta!, sectores), titulo, ruta);
});

test('D130: en una ruta que no es de ninguna sección queda el nombre de la app', () => {
  for (const ruta of ['/sector/no-existe', '/comercio/no-existe', '/otra']) assert.equal(tituloDeSeccion(ruta, sectores), 'Panel de Fondeo', ruta);
});
