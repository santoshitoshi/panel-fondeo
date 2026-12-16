import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ETIQUETA_ROL, ROLES, capacidadesDe, decidirEnvio, esRol, motivoSinPermiso, puede } from './permisos.ts';

test('aprobar envíos: solo Supervisor y Administrador', () => {
  assert.equal(puede('analista', 'aprobar_envios'), false);
  assert.equal(puede('supervisor', 'aprobar_envios'), true);
  assert.equal(puede('administrador', 'aprobar_envios'), true);
});

test('Configuración: solo Administrador', () => {
  assert.equal(puede('analista', 'configuracion'), false);
  assert.equal(puede('supervisor', 'configuracion'), false);
  assert.equal(puede('administrador', 'configuracion'), true);
});

test('sin sesión no hay ningún permiso', () => {
  assert.equal(puede(null, 'aprobar_envios'), false);
  assert.equal(puede(undefined, 'configuracion'), false);
});

test('esRol acepta solo los tres roles', () => {
  for (const r of ROLES) assert.equal(esRol(r), true);
  for (const x of ['admin', 'Analista', '', 3, null, undefined]) assert.equal(esRol(x), false);
});

test('cada rol tiene etiqueta y cada permiso un motivo en español', () => {
  assert.deepEqual(ROLES.map((r) => ETIQUETA_ROL[r]), ['Analista', 'Supervisor', 'Administrador']);
  assert.match(motivoSinPermiso('aprobar_envios'), /Supervisor/);
  assert.match(motivoSinPermiso('configuracion'), /Administrador/);
});

test('D71: desactivar la aprobación: solo Supervisor y Administrador', () => {
  assert.equal(puede('analista', 'desactivar_aprobacion'), false);
  assert.equal(puede('supervisor', 'desactivar_aprobacion'), true);
  assert.equal(puede('administrador', 'desactivar_aprobacion'), true);
  assert.equal(puede(null, 'desactivar_aprobacion'), false);
  assert.match(motivoSinPermiso('desactivar_aprobacion'), /Supervisor/);
});

test('D71: decidirEnvio — el Analista nunca envía: aprobar se rechaza y el envío directo queda pendiente', () => {
  assert.equal(decidirEnvio('analista', true), 'rechazar');
  assert.equal(decidirEnvio('analista', false), 'pendiente');
});

test('D71: decidirEnvio — Supervisor y Administrador envían, aprueben o no', () => {
  for (const rol of ['supervisor', 'administrador'] as const) {
    assert.equal(decidirEnvio(rol, true), 'enviar');
    assert.equal(decidirEnvio(rol, false), 'enviar');
  }
});

test('D71: decidirEnvio — sin sesión no se envía nada', () => {
  assert.equal(decidirEnvio(null, true), 'rechazar');
  assert.equal(decidirEnvio(undefined, false), 'pendiente');
});

test('D116: capacidadesDe coincide con puede() para cada permiso que tiene pantalla', () => {
  for (const rol of ROLES) {
    const lista = capacidadesDe(rol);
    assert.ok(lista.length >= 3 && lista.length <= 4, rol);
    for (const permiso of ['aprobar_envios', 'desactivar_aprobacion'] as const) {
      assert.equal(lista.find((c) => c.permiso === permiso)?.permitido, puede(rol, permiso), `${rol} ${permiso}`);
    }
    assert.equal(lista.some((c) => c.permiso === 'configuracion'), false, 'sin pantalla de Configuración no se promete nada');
  }
});

test('D116: lo que el Analista no puede hacer nombra a los roles que sí, según los permisos', () => {
  const textos = capacidadesDe('analista').filter((c) => !c.permitido).map((c) => c.texto).join(' ');
  assert.match(textos, /Supervisor o (un )?Administrador/);
  assert.equal(capacidadesDe('supervisor').every((c) => c.permitido), true);
});

test('D126: con textos de IA nadie envía sin aprobar, pero quien puede sigue aprobando', () => {
  for (const rol of ['supervisor', 'administrador'] as const) {
    assert.equal(decidirEnvio(rol, false, true), 'pendiente');
    assert.equal(decidirEnvio(rol, true, true), 'enviar');
  }
  assert.equal(decidirEnvio('analista', true, true), 'rechazar');
  assert.equal(decidirEnvio('analista', false, true), 'pendiente');
});
