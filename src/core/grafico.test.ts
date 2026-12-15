import { test } from 'node:test';
import assert from 'node:assert/strict';
import { maximoDelEje, promedioMovil, puntosTendencia, rutaLineaConHuecos, totalesPorCanal } from './grafico.ts';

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

import { picoDeVentas, rutaArea, rutaLinea, segmentosDona } from './grafico.ts';

test('picoDeVentas: apilado suma caja y web; en líneas manda el mayor de caja, web o promedio', () => {
  const serie = [{ caja: 100, web: 50 }, { caja: 80, web: 90 }];
  assert.equal(picoDeVentas(serie, [null, 120], true), 170);
  assert.equal(picoDeVentas(serie, [null, 120], false), 120);
  assert.equal(picoDeVentas(serie, [null, 60], false), 100);
  assert.equal(picoDeVentas([], [], true), 0);
});

test('rutaLinea y rutaArea: trazos SVG con dos decimales como máximo', () => {
  const a = [{ x: 0, y: 10 }, { x: 5.123, y: 4 }];
  assert.equal(rutaLinea(a), 'M0,10L5.12,4');
  assert.equal(rutaLinea([]), '');
  const base = [{ x: 0, y: 20 }, { x: 5.123, y: 20 }];
  assert.equal(rutaArea(a, base), 'M0,10L5.12,4L5.12,20L0,20Z');
  assert.equal(rutaArea([], []), '');
});

test('segmentosDona: arranca arriba, gira a la derecha y la fracción de cada uno suma 1', () => {
  const [mitad, otra] = segmentosDona([1, 1], 50, 50, 40, 20);
  assert.equal(mitad!.d, 'M50,10A40,40 0 0 1 50,90L50,70A20,20 0 0 0 50,30Z');
  assert.deepEqual(mitad!.medio, { x: 80, y: 50 }); // en el medio del anillo, a las 3
  assert.equal(otra!.d, 'M50,90A40,40 0 0 1 50,10L50,30A20,20 0 0 0 50,70Z');
  assert.equal(mitad!.fraccion + otra!.fraccion, 1);
});

test('segmentosDona: lo que pasa de la mitad usa el arco grande, el cero se omite y uno solo es un anillo entero', () => {
  const tres = segmentosDona([3, 0, 1], 50, 50, 40, 20);
  assert.deepEqual(tres.map((s) => [s.indice, s.fraccion]), [[0, 0.75], [2, 0.25]]);
  assert.match(tres[0]!.d, /^M50,10A40,40 0 1 1 /);
  const entero = segmentosDona([0, 7], 50, 50, 40, 20);
  assert.equal(entero.length, 1);
  assert.equal(entero[0]!.indice, 1);
  assert.equal(entero[0]!.d, 'M50,10A40,40 0 1 1 50,90A40,40 0 1 1 50,10ZM50,30A20,20 0 1 0 50,70A20,20 0 1 0 50,30Z');
  assert.deepEqual(segmentosDona([0, 0], 50, 50, 40, 20), []);
  assert.deepEqual(segmentosDona([], 50, 50, 40, 20), []);
});

test('puntosTendencia: reparte los valores a lo ancho y escala la altura entre su mínimo y su máximo', () => {
  assert.deepEqual(puntosTendencia([10, 30, 20], 100, 20), [{ x: 0, y: 20 }, { x: 50, y: 0 }, { x: 100, y: 10 }]);
  assert.deepEqual(puntosTendencia([5, 5, 5], 100, 20), [{ x: 0, y: 10 }, { x: 50, y: 10 }, { x: 100, y: 10 }]); // sin variación, línea al medio
  assert.deepEqual(puntosTendencia([7], 100, 20), [{ x: 50, y: 10 }]);
  assert.deepEqual(puntosTendencia([], 100, 20), []);
});

test('rutaLineaConHuecos: un null corta la línea en dos trazos; sin huecos es una línea normal; todo null, vacío', () => {
  const p = (x: number, y: number) => ({ x, y });
  assert.equal(rutaLineaConHuecos([p(0, 1), p(10, 2), null, p(30, 3), p(40, 4)]), 'M0,1L10,2M30,3L40,4');
  assert.equal(rutaLineaConHuecos([p(0, 1), p(10, 2)]), rutaLinea([p(0, 1), p(10, 2)]));
  assert.equal(rutaLineaConHuecos([null, p(5, 5), null]), 'M5,5');
  assert.equal(rutaLineaConHuecos([null, null]), '');
});
