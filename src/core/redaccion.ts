// Lo que la API de Claude redacta de un análisis (D121) y cómo se comprueba. Lógica pura.
//
// Claude recibe los textos del análisis de demostración (ya con las cifras calculadas por core) y solo los reescribe. Cada texto que
// vuelve se compara con el suyo: no puede traer un número, un número escrito en palabras ni un "subió/bajó" que el original no tenga.
// Esto controla cifras y sentido, no todo el significado.

export type Redaccion = { titular: string; puntos: string[]; recomendacion: string | null };

export type MotivoDeRechazo = 'cifras_distintas' | 'texto_no_permitido';

const MAX_TEXTO = 600;

const esTexto = (x: unknown): x is string => typeof x === 'string' && x.trim().length > 0 && x.length <= MAX_TEXTO;

/** La respuesta del modelo (o lo guardado) con la misma forma que el borrador; null si no la tiene. */
export function leerRedaccion(crudo: unknown, borrador: Redaccion): Redaccion | null {
  if (typeof crudo !== 'object' || crudo === null) return null;
  const { titular, puntos, recomendacion } = crudo as Record<string, unknown>;
  if (!esTexto(titular) || !Array.isArray(puntos) || puntos.length !== borrador.puntos.length || !puntos.every(esTexto)) return null;
  if (borrador.recomendacion === null) return recomendacion === null ? { titular, puntos, recomendacion: null } : null;
  return esTexto(recomendacion) ? { titular, puntos, recomendacion } : null;
}

/** Signo (solo al empezar una palabra), "$", número y lo que va pegado ("%" o letras: "10.7x", "4k"). */
const NUMERO = /((?<![\p{L}\p{N}])[+-])?(\$\s?)?(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?(\s?%|\p{L}+)?/gu;

/** "un" y "una" quedan afuera: casi siempre son artículos. */
const NUMERO_EN_PALABRAS = /(?<!\p{L})(cero|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|trece|catorce|quince|dieci\p{L}+|veint\p{L}+|treinta|cuarenta|cincuenta|sesenta|setenta|ochenta|noventa|cien|ciento|cientos|\p{L}+cientos|quinientos|mil|miles|millón|millones|mitad|doble|triple|tercio)(?!\p{L})/gu;

const SUBE = /(?<!\p{L})(subi|sube|aument|creci|crece|mejor)/u;
const BAJA = /(?<!\p{L})(baj|cay|cae|disminu|empeor|reduj)/u;

/** Las cifras de un texto, en forma comparable: "$4,120.00" y "$4,120" son la misma. */
function listaDeCifras(texto: string): string[] {
  const limpio = texto.toLowerCase().replaceAll('−', '-');
  const numeros = [...limpio.matchAll(NUMERO)].map(([, signo = '', peso, entero, decimales = '', sufijo = '']) =>
    `${signo}${peso === undefined ? '' : '$'}${Number(entero!.replaceAll(',', '') + decimales)}${sufijo.trim()}`);
  return [...numeros, ...[...limpio.matchAll(NUMERO_EN_PALABRAS)].map((m) => m[0])];
}

function cambiaLasCifras(original: string, nuevo: string): boolean {
  const permitidas = new Set(listaDeCifras(original));
  if (listaDeCifras(nuevo).some((c) => !permitidas.has(c))) return true;
  const [a, b] = [original.toLowerCase(), nuevo.toLowerCase()];
  return (SUBE.test(b) && !SUBE.test(a)) || (BAJA.test(b) && !BAJA.test(a));
}

const paresDe = (borrador: Redaccion, redaccion: Redaccion): [string, string][] => [
    [borrador.titular, redaccion.titular],
    ...borrador.puntos.map((p, i): [string, string] => [p, redaccion.puntos[i]!]),
    ...(borrador.recomendacion === null ? [] : [[borrador.recomendacion, redaccion.recomendacion!] as [string, string]]),
];

export function motivoDeRechazo(borrador: Redaccion, redaccion: Redaccion): MotivoDeRechazo | null {
  return paresDe(borrador, redaccion).some(([a, b]) => cambiaLasCifras(a, b)) ? 'cifras_distintas' : null;
}

// Un mensaje que sale a alguien se compara más estricto que un análisis (D125): no puede perder una cifra ni un nombre, ni ganar
// presión o datos internos.

const MES = /(?<!\p{L})(ene|feb|mar|abr|may|jun|jul|ago|sep|oct|nov|dic|enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)(?!\p{L})/gu;
const PRESION = /embarg|legal|demanda|judicial|multa|penaliz|recargo|cr[ée]dito|bur[óo]|consecuencia|amenaz|urgente|[úu]ltimo aviso|inmediat|obligad|exigimos|sanci/iu;
const INTERNO = /alerta|conciliaci|cobertura|renovaci|riesgo|score|candidato|nota interna/iu;

/** Todas las cifras y meses, contando repeticiones. */
const huella = (texto: string): string => [...listaDeCifras(texto), ...[...texto.toLowerCase().matchAll(MES)].map((m) => m[0])].sort().join('|');

export function motivoDeRechazoDeMensaje(borrador: Redaccion, redaccion: Redaccion, literales: readonly string[]): MotivoDeRechazo | null {
  for (const [original, nuevo] of paresDe(borrador, redaccion)) {
    if (huella(original) !== huella(nuevo) || cambiaLasCifras(original, nuevo)) return 'cifras_distintas';
    const agrega = (patron: RegExp): boolean => patron.test(nuevo) && !patron.test(original);
    if (/[\r\n]/.test(nuevo) || agrega(PRESION) || agrega(INTERNO)) return 'texto_no_permitido';
    if (literales.some((l) => original.includes(l) && !nuevo.includes(l))) return 'texto_no_permitido';
  }
  return null;
}
