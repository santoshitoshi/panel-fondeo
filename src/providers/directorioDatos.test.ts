import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { directorioDeDatos } from './directorioDatos.ts';

test('en Vercel los datos van a la carpeta temporal; fuera de Vercel, a .datos/ del proyecto', () => {
  assert.equal(directorioDeDatos({ VERCEL: '1' }, '/proyecto', '/tmp'), join('/tmp', 'panel-fondeo'));
  assert.equal(directorioDeDatos({}, '/proyecto', '/tmp'), join('/proyecto', '.datos'));
});
