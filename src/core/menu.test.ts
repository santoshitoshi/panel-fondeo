import { test } from 'node:test';
import assert from 'node:assert/strict';
import { indiceDeMenu } from './menu.ts';

test('indiceDeMenu: las flechas dan la vuelta y Inicio/Fin saltan a los extremos', () => {
  assert.equal(indiceDeMenu(0, 3, 'ArrowDown'), 1);
  assert.equal(indiceDeMenu(2, 3, 'ArrowDown'), 0);
  assert.equal(indiceDeMenu(0, 3, 'ArrowUp'), 2);
  assert.equal(indiceDeMenu(2, 3, 'ArrowUp'), 1);
  assert.equal(indiceDeMenu(1, 3, 'Home'), 0);
  assert.equal(indiceDeMenu(1, 3, 'End'), 2);
});

test('indiceDeMenu: sin foco previo (-1) ArrowDown va al primero y ArrowUp al último; sin ítems devuelve -1', () => {
  assert.equal(indiceDeMenu(-1, 3, 'ArrowDown'), 0);
  assert.equal(indiceDeMenu(-1, 3, 'ArrowUp'), 2);
  assert.equal(indiceDeMenu(0, 0, 'ArrowDown'), -1);
});
