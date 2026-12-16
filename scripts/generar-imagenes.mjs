// Genera las imágenes de la marca a partir de los originales de public/fondos (D92).
// Usa `sharp`, que ya viene instalado con Next.js (no se agrega a package.json). Correr: node scripts/generar-imagenes.mjs
import { writeFile } from 'node:fs/promises';
import sharp from 'sharp';

const CARPETA = new URL('../public/fondos/', import.meta.url);
const ruta = (nombre) => decodeURIComponent(new URL(nombre, CARPETA).pathname).replace(/^\/(\w:)/, '$1');

const AZUL_DEL_2_EN_FONDO_CLARO = [11, 37, 69];

// El banner y la foto de la barra lateral traen dibujada una grilla fina (D113, D114 la quitan): cada línea se rellena
// interpolando entre los píxeles de sus dos lados, salvo donde hay un borde marcado (las cintas y burbujas quedan).
// `x`, `y`: centro de cada línea; `alto`, `ancho`: tramo donde está dibujada.
const GRILLA_BARRA = {
  x: [59.5, 119.5, 179.5, 239.5, 300, 360], alto: [420, 1960],
  y: [470, 545, 620, 695, 769.5, 844, 919, 994, 1069, 1144, 1219, 1294, 1394, 1472, 1556.5, 1631.5, 1706, 1781, 1856, 1924], ancho: [0, 416],
};
const GRILLA_BANNER = {
  x: [1125, 1194.5, 1263.5, 1333, 1402.5, 1471.5, 1541, 1610.5, 1679.5, 1749, 1818.5, 1887.5, 1957, 2026.5, 2095.5, 2164.5, 2370, 2440, 2507], alto: [0, 352],
  y: [29, 100, 171.5, 242.5, 314], ancho: [1080, 2540],
};

async function sinGrilla(archivo, grilla) {
  const { data, info } = await sharp(ruta(archivo)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  const luz = (i) => 0.3 * data[i] + 0.6 * data[i + 1] + 0.1 * data[i + 2];
  /** `paso`: distancia en bytes entre píxeles a lo ancho de la línea. */
  const borrar = (centro, paso) => {
    const a = centro - 4 * paso;
    const b = centro + 4 * paso;
    if (Math.abs(luz(a) - luz(b)) > 30) return;
    for (let d = -3; d <= 3; d++) {
      const p = centro + d * paso;
      const t = (d + 4) / 8;
      if (luz(p) - (luz(a) * (1 - t) + luz(b) * t) > 45) continue;
      for (let c = 0; c < 3; c++) data[p + c] = Math.round(data[a + c] * (1 - t) + data[b + c] * t);
    }
  };
  for (const x of grilla.x) for (let y = grilla.alto[0]; y < grilla.alto[1]; y++) borrar((y * width + Math.round(x)) * 3, 3);
  for (const y of grilla.y) for (let x = grilla.ancho[0]; x < grilla.ancho[1]; x++) borrar((Math.round(y) * width + x) * 3, width * 3);
  return sharp(data, { raw: { width, height, channels: 3 } });
}

await (await sinGrilla('banner.jpeg', GRILLA_BANNER)).webp({ quality: 84 }).toFile(ruta('banner.webp')); // encabezado de Inicio y Agentes (D92)
await (await sinGrilla('barra.jpeg', GRILLA_BARRA)).webp({ quality: 82 }).toFile(ruta('barra.webp')); // fondo de la barra lateral (D93)

// Fotos de sector y fondo de Inicio (D94). Cada foto sale en dos tamaños: el encabezado de Sector y la tarjeta (96 px de alto a doble densidad).
// El lado derecho se aclara al generar (D95): `encabezado` y `tarjeta` son el brillo de cada versión; 1 la deja como el original.
const BRILLO = {
  agropecuario: { encabezado: 1.75, tarjeta: 1.75 },
  turismo: { encabezado: 1.6, tarjeta: 1.6 },
  gastronomia: { encabezado: 1.35, tarjeta: 1 },
  minorista: { encabezado: 1.3, tarjeta: 1 },
  salud: { encabezado: 1.2, tarjeta: 1 },
};

/** La foto con el brillo subido de forma gradual: nada hasta el 35% del ancho y entero desde el 65%. */
async function aclarada(archivo, brillo) {
  const original = sharp(ruta(archivo));
  if (brillo === 1) return original.toBuffer();
  const { width, height } = await original.metadata();
  const rampa = Buffer.from(`<svg width="${width}" height="${height}"><defs><linearGradient id="r"><stop offset="0.35" stop-color="#fff" stop-opacity="0"/><stop offset="0.65" stop-color="#fff"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#r)"/></svg>`);
  const clara = await sharp(ruta(archivo)).modulate({ brightness: brillo }).ensureAlpha().composite([{ input: rampa, blend: 'dest-in' }]).png().toBuffer();
  return original.composite([{ input: clara }]).png().toBuffer();
}

for (const [sector, brillo] of Object.entries(BRILLO)) {
  const archivo = `sector-${sector}.jpeg`;
  await sharp(await aclarada(archivo, brillo.encabezado)).webp({ quality: 76 }).toFile(ruta(`sector-${sector}.webp`));
  await sharp(await aclarada(archivo, brillo.tarjeta)).resize({ width: 1600 }).webp({ quality: 74 }).toFile(ruta(`sector-${sector}-tarjeta.webp`));
}
// Fondo general (D112): el original mide 1344 px; se amplía a 2560 con un enfoque muy leve.
await sharp(ruta('fondo-general.jpeg')).resize({ width: 2560, kernel: 'lanczos3' }).sharpen({ sigma: 0.6, m1: 0.4, m2: 0.8 }).webp({ quality: 88, effort: 6 }).toFile(ruta('fondo-general.webp'));

// El original tiene el fondo blanco opaco y el "2" también es blanco: se separan por zonas blancas conectadas.
const { data, info } = await sharp(ruta('logo-b2b.png')).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const { width: W, height: H } = info;
const rojo = (p) => data[p * 4];
const esBlanco = (p) => rojo(p) > 200 && data[p * 4 + 1] > 225;
const vecinos = (p) => [p % W > 0 ? p - 1 : -1, p % W < W - 1 ? p + 1 : -1, p - W, p + W].filter((q) => q >= 0 && q < W * H);

// La zona blanca más grande es el "2"; las demás (huecos de las B y exterior derecho) son fondo.
const visto = new Uint8Array(W * H);
const zonas = [];
for (let inicio = 0; inicio < W * H; inicio++) {
  if (visto[inicio] || !esBlanco(inicio)) continue;
  const zona = [inicio];
  visto[inicio] = 1;
  for (let i = 0; i < zona.length; i++) {
    for (const q of vecinos(zona[i])) if (!visto[q] && esBlanco(q)) { visto[q] = 1; zona.push(q); }
  }
  zonas.push(zona);
}
zonas.sort((a, b) => b.length - a.length);
const [dos, ...fondo] = zonas;

const FONDO = 1;
const DOS = 2;
const clase = new Uint8Array(W * H);
for (const p of dos) clase[p] = DOS;
for (const zona of fondo) for (const p of zona) clase[p] = FONDO;

const cerca = (p, buscada) => {
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
    const x = (p % W) + dx;
    const y = Math.floor(p / W) + dy;
    if (x >= 0 && x < W && y >= 0 && y < H && clase[y * W + x] === buscada) return true;
  }
  return false;
};
const AZULES = [[25, 118, 210], [58, 183, 250]];
// El azul del borde es el del píxel azul pleno más cercano (el hueco del "2" es azul oscuro aunque caiga a la derecha del centro).
const azulDe = (p) => {
  for (let radio = 0; radio <= 8; radio++) {
    for (let dy = -radio; dy <= radio; dy++) for (let dx = -radio; dx <= radio; dx++) {
      const x = (p % W) + dx;
      const y = Math.floor(p / W) + dy;
      if (x < 0 || x >= W || y < 0 || y >= H) continue;
      const q = y * W + x;
      const azul = AZULES.find(([r, g, b]) => Math.abs(rojo(q) - r) + Math.abs(data[q * 4 + 1] - g) + Math.abs(data[q * 4 + 2] - b) < 24);
      if (azul) return azul;
    }
  }
  return AZULES[p % W < W / 2 ? 0 : 1];
};
// Cuánto de blanco tiene un píxel de borde sobre su azul (0 = azul, 1 = blanco).
const blancura = (p) => Math.min(1, Math.max(0, (rojo(p) - azulDe(p)[0]) / (255 - azulDe(p)[0])));

// El original deja una línea blanca de 2 px arriba y abajo: se recorta.
const MARGEN = 2;

/** `colorDel2`: null lo deja blanco, un color lo pinta y 'calado' lo deja transparente. */
async function logo(colorDel2, nombre) {
  const calado = colorDel2 === 'calado';
  const salida = Buffer.from(data);
  for (let p = 0; p < W * H; p++) {
    const pintar = ([r, g, b], a) => salida.set([r, g, b, a], p * 4);
    if (clase[p] === FONDO) pintar(azulDe(p), 0);
    else if (clase[p] === DOS) { if (calado) pintar(azulDe(p), 0); else if (colorDel2) pintar(colorDel2, 255); }
    else if (cerca(p, FONDO)) pintar(azulDe(p), Math.round(255 * (1 - blancura(p))));
    else if (calado && cerca(p, DOS)) pintar(azulDe(p), Math.round(255 * (1 - blancura(p))));
    else if (colorDel2 && cerca(p, DOS)) {
      const t = blancura(p);
      pintar(azulDe(p).map((c, i) => Math.round(c + (colorDel2[i] - c) * t)), 255);
    }
  }
  await sharp(salida, { raw: { width: W, height: H, channels: 4 } }).extract({ left: 0, top: MARGEN, width: W, height: H - 2 * MARGEN }).png({ compressionLevel: 9 }).toFile(ruta(nombre));
}

await logo(null, 'logo-b2b-fondo-oscuro.png');
await logo(AZUL_DEL_2_EN_FONDO_CLARO, 'logo-b2b-fondo-claro.png');
await logo('calado', 'logo-b2b-marca-agua.png'); // marca de agua del fondo (D113): pintado, el "2" la vuelve un bloque macizo

// Íconos de la pestaña (D93): el logo para fondo oscuro sobre un cuadro azul noche, porque su "2" blanco se pierde en una pestaña clara.
const APP = ruta('../../src/app/');
const AZUL_NOCHE = '#0b2038';

/** Un PNG cuadrado de `lado` px. `ancho` es la parte del lado que ocupa el logo; `radio`, la de las esquinas (0: cuadrado). */
async function icono(lado, { ancho = 0.86, radio = 0.18 } = {}) {
  const marca = await sharp(ruta('logo-b2b-fondo-oscuro.png')).resize({ width: Math.round(lado * ancho) }).png().toBuffer();
  const fondo = Buffer.from(`<svg width="${lado}" height="${lado}"><rect width="${lado}" height="${lado}" rx="${lado * radio}" fill="${AZUL_NOCHE}"/></svg>`);
  return sharp(fondo).composite([{ input: marca, gravity: 'center' }]).png({ compressionLevel: 9 }).toBuffer();
}

/** Un .ico es un índice seguido de las imágenes; cada una puede ser un PNG tal cual. */
function ico(imagenes) {
  const cabecera = Buffer.alloc(6 + 16 * imagenes.length);
  cabecera.writeUInt16LE(1, 2);
  cabecera.writeUInt16LE(imagenes.length, 4);
  let posicion = cabecera.length;
  imagenes.forEach(({ lado, png }, i) => {
    const e = 6 + 16 * i;
    cabecera.writeUInt8(lado, e);
    cabecera.writeUInt8(lado, e + 1);
    cabecera.writeUInt16LE(1, e + 4);
    cabecera.writeUInt16LE(32, e + 6);
    cabecera.writeUInt32LE(png.length, e + 8);
    cabecera.writeUInt32LE(posicion, e + 12);
    posicion += png.length;
  });
  return Buffer.concat([cabecera, ...imagenes.map((x) => x.png)]);
}

const chicos = await Promise.all([16, 32, 48].map(async (lado) => ({ lado, png: await icono(lado, { ancho: 0.94 }) })));
await writeFile(APP + 'favicon.ico', ico(chicos));
await writeFile(APP + 'icon.png', await icono(192));
await writeFile(APP + 'apple-icon.png', await icono(180, { radio: 0 })); // iOS redondea solo
