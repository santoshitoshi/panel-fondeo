import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BLOQUEO_MS, MAX_FALLOS, crearLimitador, textoBloqueo } from './intentos.ts';

const K = ['usuario:ana', 'ip:1.1.1.1'];

test('con 4 fallos todavía deja intentar; el 5.º bloquea 5 minutos', () => {
  const l = crearLimitador();
  for (let i = 0; i < MAX_FALLOS - 1; i++) l.registrarFallo(K, 1_000 + i);
  assert.equal(l.bloqueoRestanteMs(K, 2_000), 0);
  l.registrarFallo(K, 3_000);
  assert.equal(l.bloqueoRestanteMs(K, 3_000), BLOQUEO_MS);
  assert.equal(l.bloqueoRestanteMs(K, 3_000 + BLOQUEO_MS - 1), 1);
  assert.equal(l.bloqueoRestanteMs(K, 3_000 + BLOQUEO_MS), 0);
});

test('pasado el bloqueo se empieza de cero: hacen falta otros 5 fallos', () => {
  const l = crearLimitador();
  for (let i = 0; i < MAX_FALLOS; i++) l.registrarFallo(K, 1_000);
  const despues = 1_000 + BLOQUEO_MS + 1;
  l.registrarFallo(K, despues);
  assert.equal(l.bloqueoRestanteMs(K, despues), 0);
});

test('los fallos viejos (fuera de la ventana de 5 minutos) no se acumulan', () => {
  const l = crearLimitador();
  for (let i = 0; i < MAX_FALLOS - 1; i++) l.registrarFallo(K, 0);
  l.registrarFallo(K, BLOQUEO_MS + 1);
  assert.equal(l.bloqueoRestanteMs(K, BLOQUEO_MS + 1), 0);
});

test('un ingreso correcto borra los fallos del usuario', () => {
  const l = crearLimitador();
  for (let i = 0; i < MAX_FALLOS - 1; i++) l.registrarFallo(K, 0);
  l.registrarExito(K);
  l.registrarFallo(K, 1);
  assert.equal(l.bloqueoRestanteMs(K, 1), 0);
});

test('usuario e IP cuentan por separado: bloquea el que llegue primero a 5', () => {
  const l = crearLimitador();
  for (let i = 0; i < MAX_FALLOS; i++) l.registrarFallo(['usuario:ana', `ip:9.9.9.${i}`], 0);
  assert.equal(l.bloqueoRestanteMs(['usuario:ana', 'ip:2.2.2.2'], 1), BLOQUEO_MS - 1); // mismo usuario, otra IP: bloqueado
  assert.equal(l.bloqueoRestanteMs(['usuario:beto', 'ip:9.9.9.0'], 1), 0); // otro usuario desde una IP con 1 solo fallo
  const m = crearLimitador();
  for (let i = 0; i < MAX_FALLOS; i++) m.registrarFallo([`usuario:u${i}`, 'ip:7.7.7.7'], 0);
  assert.ok(m.bloqueoRestanteMs(['usuario:otro', 'ip:7.7.7.7'], 1) > 0); // misma IP, otro usuario: bloqueado
  assert.equal(m.bloqueoRestanteMs(['usuario:otro', 'ip:8.8.8.8'], 1), 0);
});

test('el mensaje dice cuánto falta, redondeando hacia arriba', () => {
  assert.match(textoBloqueo(BLOQUEO_MS), /5 minutos/);
  assert.match(textoBloqueo(61_000), /2 minutos/);
  assert.match(textoBloqueo(1), /1 minuto\b/);
});
