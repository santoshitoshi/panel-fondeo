import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hashearClave, verificarClave } from './claves.ts';

test('el hash tiene formato scrypt y no contiene la clave', () => {
  const h = hashearClave('Analista#Fondeo26');
  assert.match(h, /^scrypt\$\d+\$\d+\$\d+\$[0-9a-f]+\$[0-9a-f]+$/);
  assert.ok(!h.includes('Analista#Fondeo26'));
});

test('la clave correcta verifica y las demás no', () => {
  const h = hashearClave('Analista#Fondeo26');
  assert.equal(verificarClave('Analista#Fondeo26', h), true);
  assert.equal(verificarClave('demo124', h), false);
  assert.equal(verificarClave('', h), false);
  assert.equal(verificarClave('DEMO123', h), false);
});

test('la misma clave da hashes distintos (sal aleatoria) y los dos verifican', () => {
  const a = hashearClave('x');
  const b = hashearClave('x');
  assert.notEqual(a, b);
  assert.equal(verificarClave('x', a), true);
  assert.equal(verificarClave('x', b), true);
});

test('con la misma sal el hash es el mismo (determinístico)', () => {
  const sal = Buffer.from('00112233445566778899aabbccddeeff', 'hex');
  assert.equal(hashearClave('x', sal), hashearClave('x', sal));
});

test('un hash mal formado o con parámetros inválidos no verifica ni lanza', () => {
  for (const malo of ['', 'Analista#Fondeo26', 'scrypt$1$2$3', 'bcrypt$16384$8$1$aa$bb', 'scrypt$x$8$1$aa$bb', 'scrypt$16384$8$1$$', 'scrypt$3$8$1$aa$bb']) {
    assert.equal(verificarClave('Analista#Fondeo26', malo), false, malo);
  }
});
