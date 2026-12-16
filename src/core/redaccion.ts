// Lo que la API de Claude puede redactar (D128) y cómo se comprueba. Lógica pura.
//
// Los hechos (cifras, fechas, estado de la cuota, si subió o bajó) los escribe el código con los datos de core. Claude no los recibe:
// solo llena huecos de cortesía (saludo, transición, despedida) alrededor de ellos. Cada hueco se revisa: sin cifras, fechas ni
// palabras con las que se afirma un hecho. Es una lista de lo prohibido, así que controla palabras, no todo el significado.

export const CAMPOS_DE_MENSAJE = ['saludo', 'transicion', 'despedida'] as const;
export const CAMPOS_DE_ANALISIS = ['entrada', 'cierre'] as const;

export type Huecos<C extends string = string> = Record<C, string>;

export type MotivoDeRechazo = 'escribe_cifras' | 'afirma_hechos' | 'texto_no_permitido';

const MAX_HUECO = 200;

/** La respuesta del modelo (o lo guardado) con un texto en cada campo; null si no la tiene. */
export function leerHuecos<C extends string>(crudo: unknown, campos: readonly C[]): Huecos<C> | null {
  if (typeof crudo !== 'object' || crudo === null) return null;
  const pares = campos.map((c): [C, unknown] => [c, (crudo as Record<string, unknown>)[c]]);
  return pares.every(([, t]) => typeof t === 'string' && t.trim().length > 0) ? (Object.fromEntries(pares) as Huecos<C>) : null;
}

/** Solo letras del español y puntuación: sin dígitos, símbolos, saltos de línea ni letras de otros alfabetos que se les parezcan. */
const CARACTERES = /^[a-záéíóúüñ ,.;:!¡?¿]+$/i;
/** Una mayúscula que no abre una frase es un nombre propio, que Claude no conoce. */
const NOMBRE_PROPIO = /(?<![.!?¡¿:]\s*)(?<!^\s*)(?<![a-záéíóúüñ])[A-ZÁÉÍÓÚÜÑ]/;
const CIFRA_ESCRITA = /[\d$%€½¼¾０-９]/;

const PRESION = /embarg|legal|demanda|judicial|multa|penaliz|recargo|cr[ée]dito|bur[óo]|consecuencia|amenaz|urgente|[úu]ltimo aviso|inmediat|obligad|exigimos|sanci/i;
const INTERNO = /alerta|conciliaci|cobertura|renovaci|riesgo|score|candidato|nota interna/i;

// Lo que sigue se compara sin acentos y en minúsculas, palabra por palabra.

/** Cortesías fijas que usan palabras de las listas: se quitan antes de mirar. */
const CORTESIAS = [
  /\b(buen|buenos|buenas|excelente|feliz|lindo|gran) (dia|dias|tarde|tardes)\b/g,
  /\bno dudes en (escribirnos|llamarnos|contactarnos|preguntarnos)\b/g,
  /\bes un (gusto|placer) (saludarte|escribirte)\b/g,
  /\b(quedamos|estamos) a (tu|la|su) (orden|disposicion)\b/g,
  /\bmucho gusto\b/g,
];

const palabras = (alternativas: readonly string[]): RegExp => new RegExp(`\\b(?:${alternativas.join('|')})\\b`);

const NUMEROS = palabras([
  'cero', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce', 'trece', 'catorce', 'quince', 'dieci\\w+', 'veint\\w+',
  'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa', 'cien\\w*', '\\w+cientos', 'quinient\\w+', 'mil', 'miles', 'millon\\w*', 'mitad', 'doble', 'triple', 'tercio',
  'primer\\w*', 'segund\\w+', 'tercer\\w*', 'unic[oa]s?', 'vari[oa]s', 'much[oa]s?', 'poc[oa]s?', 'ningun\\w*',
]);

const HECHOS = palabras([
  // Dinero, préstamo y ventas.
  'cuot\\w+', 'pag\\w+', 'abon\\w+', 'deb(?:e|es|en|ia|ias|ido|iste)', 'deud\\w+', 'adeud\\w+', 'sald\\w+', 'prestamos?', 'dinero', 'montos?', 'dolar\\w*', 'pesos', 'centavos?',
  'cobr\\w+', 'deposit\\w+', 'cargos?', 'interes(?:es)?', 'atras\\w*', 'retras\\w*', 'mora', 'moros\\w+', 'pendientes?', 'venc\\w+', 'vigente', 'liquid\\w+', 'cancelad\\w+',
  'reembols\\w+', 'descuent\\w+', 'gratis', 'ofert\\w+', 'aprob\\w+', 'rechaz\\w+', 'ventas?', 'vend\\w+', 'ingres\\w+', 'gananci\\w+', 'ganaste', 'factur\\w+', 'productos?',
  // Cambios.
  'sub(?:e|es|en|io|iste|ieron|ida|idas|iendo|ir)', 'baj\\w+', 'aument\\w+', 'crec\\w+', 'mejor\\w*', 'empeor\\w+', 'cay\\w+', 'cae\\w*', 'disminu\\w+', 'reduj\\w+', 'reduc\\w+', 'duplic\\w+',
  // Fechas y plazos.
  'hoy', 'ayer', 'anoche', 'manana', 'semanas?', 'quincena', 'mes', 'meses', 'dias?', 'anos?', 'fechas?', 'plazos?', 'pronto', 'antes', 'despues', 'proxim\\w+', 'fin', 'final\\w*', 'inicio', 'ultim\\w+', 'vez', 'veces',
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
  'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo',
  // Verbos con los que se afirma algo de alguien.
  'es', 'son', 'era', 'eres', 'fue', 'fueron', 'fuiste', 'sera', 'seran', 'esta', 'estas', 'estan', 'estaba', 'estuvo', 'estuviste', 'qued\\w+', 'tiene', 'tienes', 'tienen', 'tenias', 'tuvo', 'tuviste', 'tendras',
  'has', 'ha', 'han', 'hay', 'hubo', 'vas', 'va', 'van', 'llevas', 'sigue', 'sigues', 'siguen', 'continua[sn]?', 'recib\\w+', 'registr\\w+', 'confirm\\w+', 'aparece\\w*', 'figura\\w*',
  'logr\\w+', 'cumpl\\w+', 'alcanz\\w+', 'super[aeo]\\w*', 'complet\\w+', 'resuelt\\w+', 'arregl\\w+',
  // Lo que niega, invierte o da algo por cierto.
  'no', 'ni', 'nunca', 'jamas', 'nada', 'nadie', 'tampoco', 'sin', 'ya', 'aun', 'todavia', 'ignor\\w+', 'olvid\\w+', 'omit\\w+', 'descart\\w+', 'desestim\\w+', 'contrario', 'error\\w*', 'equivoc\\w+',
  'aplica\\w*', 'correct\\w+', 'ciert\\w+', 'fals\\w+', 'todo', 'orden', 'listo', 'tranquil\\w+', 'preocup\\w+', 'felicit\\w+', 'felicidades', 'enhorabuena', 'noticia\\w*',
]);

function motivoDelTexto(texto: string): MotivoDeRechazo | null {
  if (CIFRA_ESCRITA.test(texto)) return 'escribe_cifras';
  if (texto.length > MAX_HUECO || !CARACTERES.test(texto) || nombraAAlguien(texto) || PRESION.test(texto) || INTERNO.test(texto)) return 'texto_no_permitido';
  let llano = texto.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
  for (const cortesia of CORTESIAS) llano = llano.replace(cortesia, ' ');
  if (NUMEROS.test(llano)) return 'escribe_cifras';
  return HECHOS.test(llano) ? 'afirma_hechos' : null;
}

/** Con todo en mayúsculas no se distinguen nombres: ahí deciden las demás reglas. */
function nombraAAlguien(texto: string): boolean {
  return texto !== texto.toUpperCase() && NOMBRE_PROPIO.test(texto);
}

export function motivoDeRechazo(huecos: Huecos): MotivoDeRechazo | null {
  return Object.values(huecos).map(motivoDelTexto).find((m) => m !== null) ?? null;
}
