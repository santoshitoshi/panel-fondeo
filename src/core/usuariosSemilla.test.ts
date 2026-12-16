import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ACCESOS_DE_DEMO, USUARIOS_DEMO, autenticar } from './usuariosSemilla.ts';

test('la semilla tiene analista, supervisor y admin con su rol', () => {
  assert.deepEqual(USUARIOS_DEMO.map((u) => [u.usuario, u.rol]), [['analista', 'analista'], ['supervisor', 'supervisor'], ['admin', 'administrador']]);
});

test('ninguna clave está en texto plano en los usuarios: solo hash scrypt', () => {
  for (const u of USUARIOS_DEMO) {
    assert.match(u.claveHash, /^scrypt\$/);
    for (const a of ACCESOS_DE_DEMO) assert.ok(!u.claveHash.includes(a.clave));
  }
});

test('las claves que muestra el login son las que validan', () => {
  assert.equal(ACCESOS_DE_DEMO.length, USUARIOS_DEMO.length);
  for (const a of ACCESOS_DE_DEMO) {
    const u = autenticar(a.usuario, a.clave);
    assert.equal(u?.usuario, a.usuario);
  }
});

test('autenticar devuelve el rol correcto', () => {
  assert.equal(autenticar('analista', 'Analista#Fondeo26')?.rol, 'analista');
  assert.equal(autenticar('supervisor', 'Supervisor#Fondeo26')?.rol, 'supervisor');
  assert.equal(autenticar('admin', 'Admin#Fondeo26')?.rol, 'administrador');
});

test('clave equivocada, usuario inexistente o clave de otro usuario: null', () => {
  assert.equal(autenticar('analista', 'Supervisor#Fondeo26'), null);
  assert.equal(autenticar('admin', 'Analista#Fondeo26'), null);
  assert.equal(autenticar('nadie', 'Analista#Fondeo26'), null);
  assert.equal(autenticar('', ''), null);
});

test('el usuario ignora mayúsculas y espacios; la clave no', () => {
  assert.equal(autenticar(' Admin ', 'Admin#Fondeo26')?.usuario, 'admin');
  assert.equal(autenticar('admin', 'ADMIN123'), null);
});
