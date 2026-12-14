import { test } from 'node:test';
import assert from 'node:assert/strict';
import { diasEntre, diaSemana, lunesDeSemana, sumarDias } from './fechas.ts';

test('sumarDias avanza y retrocede cruzando mes y año', () => {
  assert.equal(sumarDias('2026-12-13', 1), '2026-12-14');
  assert.equal(sumarDias('2026-12-31', 1), '2027-01-01');
  assert.equal(sumarDias('2026-03-01', -1), '2026-02-28');
  assert.equal(sumarDias('2026-12-13', 0), '2026-12-13');
});

test('sumarDias respeta años bisiestos', () => {
  assert.equal(sumarDias('2028-02-28', 1), '2028-02-29');
  assert.equal(sumarDias('2028-02-29', 1), '2028-03-01');
});

test('diaSemana: 0 es domingo, 1 es lunes', () => {
  assert.equal(diaSemana('2026-12-13'), 0);
  assert.equal(diaSemana('2026-12-14'), 1);
  assert.equal(diaSemana('2026-12-19'), 6);
});

test('lunesDeSemana devuelve el lunes de la semana lunes-domingo', () => {
  assert.equal(lunesDeSemana('2026-12-14'), '2026-12-14'); // lunes
  assert.equal(lunesDeSemana('2026-12-16'), '2026-12-14'); // miércoles
  assert.equal(lunesDeSemana('2026-12-13'), '2026-12-07'); // domingo pertenece a la semana que termina
  assert.equal(lunesDeSemana('2027-01-01'), '2026-12-28'); // cruza el año
});

test('diasEntre cuenta días de calendario, con signo, cruzando mes y año bisiesto', () => {
  assert.equal(diasEntre('2026-12-07', '2026-12-13'), 6);
  assert.equal(diasEntre('2026-12-13', '2026-12-07'), -6);
  assert.equal(diasEntre('2026-12-13', '2026-12-13'), 0);
  assert.equal(diasEntre('2026-12-31', '2027-01-01'), 1);
  assert.equal(diasEntre('2028-02-28', '2028-03-01'), 2);
});
