import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { almacenEnArchivos, almacenEnMemoria } from './almacen.ts';

test('memoria y archivos: leer, guardar y borrar; en archivos, sobrevive a otra instancia', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'almacen-'));
  try {
    for (const a of [almacenEnMemoria(), almacenEnArchivos(dir)]) {
      assert.equal(await a.leer('k'), null);
      await a.guardar('k', { texto: 'hola' });
      assert.deepEqual(await a.leer('k'), { texto: 'hola' });
      await a.borrar('k');
      assert.equal(await a.leer('k'), null);
    }
    await almacenEnArchivos(dir).guardar('a/b:c|d', 1);
    assert.equal(await almacenEnArchivos(dir).leer('a/b:c|d'), 1);
    writeFileSync(join(dir, readdirSync(dir)[0]!), '{roto');
    assert.equal(await almacenEnArchivos(dir).leer('a/b:c|d'), null);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('si el disco no deja escribir, el valor queda en memoria y nada lanza', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'almacen-'));
  writeFileSync(join(dir, 'archivo'), '');
  try {
    const a = almacenEnArchivos(join(dir, 'archivo'));
    await a.guardar('k', 2);
    assert.equal(await a.leer('k'), 2);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
