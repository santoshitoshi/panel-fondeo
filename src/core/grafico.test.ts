import { test } from 'node:test';
import assert from 'node:assert/strict';
import { maximoDelEje, promedioMovil, totalesPorCanal } from './grafico.ts';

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

const dia = (caja: number, web: number, i = 0) => ({ fecha: `2026-12-${String(i + 1).padStart(2, '0')}`, caja, web });

test('D46 totalesPorCanal: suma caja y web de la serie', () => {
  assert.deepEqual(totalesPorCanal([dia(100, 10), dia(200, 0), dia(0, 5)]), { caja: 300, web: 15 });
  assert.deepEqual(totalesPorCanal([]), { caja: 0, web: 0 });
});

test('D46 promedioMovil: promedio de caja + web de los 7 días que terminan en cada día; null hasta tener 7', () => {
  const serie = Array.from({ length: 9 }, (_, i) => dia(i * 100, i === 8 ? 80 : 0, i)); // totales 0,100,...,700, 880
  const media = promedioMovil(serie, 7);
  assert.equal(media.length, 9);
  assert.deepEqual(media.slice(0, 6), [null, null, null, null, null, null]);
  assert.equal(media[6], 300); // (0+100+...+600) / 7
  assert.equal(media[7], 400); // (100+...+700) / 7
  assert.equal(media[8], Math.round((200 + 300 + 400 + 500 + 600 + 700 + 880) / 7)); // 511,43 -> 511
});

test('D46 promedioMovil: ventana mayor que la serie no inventa datos', () => {
  assert.deepEqual(promedioMovil([dia(1, 1), dia(2, 2)], 7), [null, null]);
  assert.throws(() => promedioMovil([], 0), RangeError);
});
