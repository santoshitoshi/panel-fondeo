import { test } from 'node:test';
import assert from 'node:assert/strict';
import { maximoDelEje } from './grafico.ts';

test('maximoDelEje: el tope es un valor lindo que no queda por debajo del máximo', () => {
  assert.equal(maximoDelEje(0), 100);
  assert.equal(maximoDelEje(100_000), 100_000); // $1,000.00 exacto
  assert.equal(maximoDelEje(100_001), 120_000);
  assert.equal(maximoDelEje(137_000), 150_000);
  assert.equal(maximoDelEje(291_100), 300_000);
  assert.equal(maximoDelEje(310_000), 400_000);
  assert.equal(maximoDelEje(910_000), 1_000_000);
});

test('maximoDelEje: nunca deja más de 34% de espacio vacío sobre el máximo (salvo montos muy chicos)', () => {
  for (let max = 1_000; max <= 3_000_000; max = Math.round(max * 1.07)) {
    const tope = maximoDelEje(max);
    assert.ok(tope >= max, `${max} -> ${tope}`);
    assert.ok(tope / max <= 1.34, `${max} -> ${tope}`);
  }
});
