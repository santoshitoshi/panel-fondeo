'use client';

// Sonidos con Web Audio, sin archivos de audio (D73, D78). Solo en el navegador. Cualquier fallo se ignora: el sonido nunca rompe la pantalla.
import { puedeSonar, sonidoDeEvento, tonosDeSonido, type EventoSonido, type Tono } from '../../core/sonido.ts';
import { leerActuales } from '../preferencias/almacen.ts';

let contexto: AudioContext | null = null;
let ultimoMs: number | null = null;
let cambiosDeVista = 0;
const activos = new Set<{ osc: OscillatorNode; ganancia: GainNode }>();

/** Si el audio tarda más que esto en reanudarse, el sonido ya no corresponde a lo que pasó: se descarta. */
const MAX_ESPERA_MS = 250;
/** Margen antes de arrancar, para que la subida de volumen no quede en el pasado, y bajada a cero antes de parar (segundos). */
const MARGEN_INICIO = 0.01;
const RAMPA_FINAL = 0.008;

/** Al ocultar la pestaña se apaga con una rampa; al volver se desconecta lo que haya quedado congelado, antes de que suene. */
function alCambiarDeVista(): void {
  cambiosDeVista += 1;
  try {
    for (const { osc, ganancia } of activos) {
      if (contexto !== null && document.visibilityState === 'hidden') {
        const t = contexto.currentTime;
        ganancia.gain.cancelScheduledValues(t);
        ganancia.gain.setValueAtTime(ganancia.gain.value, t);
        ganancia.gain.linearRampToValueAtTime(0, t + RAMPA_FINAL);
        osc.stop(t + RAMPA_FINAL);
      } else {
        ganancia.disconnect();
      }
    }
  } catch {
    // Sin audio: la pantalla sigue igual.
  }
}

if (typeof document !== 'undefined') document.addEventListener('visibilitychange', alCambiarDeVista);

/** El AudioContext se crea recién acá, desde un gesto del usuario (clic, soltar, tecla): así el navegador lo permite. */
function obtenerContexto(): AudioContext | null {
  try {
    if (contexto === null) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (Ctor === undefined) return null;
      contexto = new Ctor();
    }
    // Safari también lo deja en 'interrupted' (llamada, pantalla bloqueada).
    if (contexto.state !== 'running' && contexto.state !== 'closed') void contexto.resume().catch(() => undefined);
    return contexto;
  } catch {
    return null;
  }
}

/** Se llama desde un gesto (enviar el login, soltar el dedo) para que el sonido que llega después ya tenga el audio listo. */
export function prepararAudio(): void {
  if (leerActuales().sonido) obtenerContexto();
}

/**
 * Suena el evento si la preferencia "Sonidos" está activa y la pestaña está a la vista; respeta el volumen elegido y deja 150 ms
 * entre un sonido y el siguiente. Nunca programa nada con el audio detenido: en iOS se acumularía y saldría todo junto después.
 */
export function sonar(evento: EventoSonido): void {
  try {
    const id = sonidoDeEvento(evento);
    if (id === null || document.visibilityState === 'hidden') return;
    const { sonido, volumen } = leerActuales();
    if (!sonido) return;
    const ahora = performance.now();
    if (!puedeSonar(ultimoMs, ahora)) return;
    const ctx = obtenerContexto();
    if (ctx === null) return;
    ultimoMs = ahora;
    const tonos = tonosDeSonido(id, volumen);
    if (ctx.state === 'running') {
      programar(ctx, tonos);
      return;
    }
    const vista = cambiosDeVista;
    void ctx.resume().then(() => {
      if (vista === cambiosDeVista && ctx.state === 'running' && performance.now() - ahora <= MAX_ESPERA_MS) programar(ctx, tonos);
    }).catch(() => undefined);
  } catch {
    // Sin audio: la pantalla sigue igual.
  }
}

function programar(ctx: AudioContext, tonos: readonly Tono[]): void {
  try {
    for (const { desdeHz, hastaHz, duracion, volumen: ganMax, ataque, retraso } of tonos) {
      const t0 = ctx.currentTime + MARGEN_INICIO + retraso;
      const fin = t0 + duracion + RAMPA_FINAL;
      const osc = ctx.createOscillator();
      const ganancia = ctx.createGain();
      const nodos = { osc, ganancia };
      osc.type = 'sine';
      osc.frequency.setValueAtTime(desdeHz, t0);
      osc.frequency.exponentialRampToValueAtTime(hastaHz, t0 + duracion);
      // Envolvente sin clics: arranca en cero, sube en el ataque, cae exponencialmente y llega a cero antes de parar.
      ganancia.gain.value = 0;
      ganancia.gain.setValueAtTime(0.0001, t0);
      ganancia.gain.exponentialRampToValueAtTime(ganMax, t0 + ataque);
      ganancia.gain.exponentialRampToValueAtTime(0.0001, t0 + duracion);
      ganancia.gain.linearRampToValueAtTime(0, fin);
      osc.connect(ganancia).connect(ctx.destination);
      osc.start(t0);
      osc.stop(fin + 0.01);
      activos.add(nodos);
      osc.onended = () => { activos.delete(nodos); osc.disconnect(); ganancia.disconnect(); };
    }
  } catch {
    // Sin audio: la pantalla sigue igual.
  }
}
