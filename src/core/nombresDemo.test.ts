import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nombreDe, primerNombreDe } from './nombresDemo.ts';
import { ETIQUETA_ROL } from './permisos.ts';
import { USUARIOS_DEMO } from './usuariosSemilla.ts';

test('D118: cada usuario de la demo tiene nombre de persona, nunca el de su rol', () => {
  const roles = new Set<string>(Object.values(ETIQUETA_ROL));
  for (const u of USUARIOS_DEMO) {
    assert.equal(nombreDe(u.usuario), u.nombre);
    assert.ok(!roles.has(nombreDe(u.usuario)) && !roles.has(primerNombreDe(u.usuario)), u.usuario);
  }
});

test('D118: el saludo usa el primer nombre', () => {
  assert.equal(primerNombreDe('admin'), 'Cris');
  assert.equal(primerNombreDe('supervisor'), 'Sam');
  assert.equal(primerNombreDe('analista'), 'Alex');
});

test('D118: un usuario que no está en la semilla (registro viejo) se muestra tal cual', () => {
  assert.equal(nombreDe('otra.persona'), 'otra.persona');
});
