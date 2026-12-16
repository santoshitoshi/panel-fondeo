import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inicialesDe, perfilDe } from './perfil.ts';
import { USUARIOS_DEMO } from './usuariosSemilla.ts';

const AHORA = Date.parse('2026-12-16T15:00:00Z');

test('D116: iniciales de la primera y la última palabra', () => {
  assert.equal(inicialesDe('Alex Rivera'), 'AR');
  assert.equal(inicialesDe('  maría del mar ortiz '), 'MO');
  assert.equal(inicialesDe('admin'), 'AD');
});

test('D116: el perfil sale solo de la sesión: cada usuario ve el suyo', () => {
  for (const u of USUARIOS_DEMO) {
    const p = perfilDe({ usuario: u.usuario, rol: u.rol }, AHORA);
    assert.equal(p.usuario, u.usuario);
    assert.equal(p.nombre, u.nombre);
    for (const otro of USUARIOS_DEMO) if (otro !== u) assert.equal(JSON.stringify(p).includes(otro.nombre), false);
  }
});

test('D116: el rol es el de la sesión y un usuario fuera de la semilla se muestra con su usuario', () => {
  const p = perfilDe({ usuario: 'otra', rol: 'analista' }, AHORA);
  assert.equal(p.nombre, 'otra');
  assert.equal(p.etiquetaRol, 'Analista');
  assert.equal(p.capacidades.some((c) => !c.permitido), true);
});

test('D116: último ingreso simulado: el día anterior en Puerto Rico, a una hora fija', () => {
  assert.match(perfilDe({ usuario: 'analista', rol: 'analista' }, AHORA).ultimoIngreso, /^15 dic 2026, \d{1,2}:\d{2} [ap]\. m\.$/);
  // 02:00 UTC del 16 todavía es 15 en Puerto Rico.
  assert.match(perfilDe({ usuario: 'analista', rol: 'analista' }, Date.parse('2026-12-16T02:00:00Z')).ultimoIngreso, /^14 dic/);
});
