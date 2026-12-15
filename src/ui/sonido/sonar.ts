'use client';

// Sonidos con Web Audio, sin archivos de audio (D73, D78). Solo en el navegador. Cualquier fallo se ignora: el sonido nunca rompe la pantalla.
import { puedeSonar, sonidoDeEvento, tonosDeSonido, type EventoSonido } from '../../core/sonido.ts';
import { leerActuales } from '../preferencias/almacen.ts';

let contexto: AudioContext | null = null;
let ultimoMs: number | null = null;

/** El AudioContext se crea recién acá, desde un gesto del usuario (clic, soltar, tecla): así el navegador lo permite. */
function obtenerContexto(): AudioContext | null {
  try {
    if (contexto === null) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (Ctor === undefined) return null;
      contexto = new Ctor();
    }
    if (contexto.state === 'suspended') void contexto.resume().catch(() => undefined);
    return contexto;
  } catch {
    return null;
  }
}

/** Se llama desde un gesto (p. ej. al enviar el login) para que el sonido que llega después ya tenga el audio listo. */
export function prepararAudio(): void {
  if (leerActuales().sonido) obtenerContexto();
}

/** Suena el evento si la preferencia "Sonidos" está activa; respeta el volumen elegido y deja 150 ms entre un sonido y el siguiente. */
export function sonar(evento: EventoSonido): void {
  try {
    const id = sonidoDeEvento(evento);
    if (id === null) return;
    const { sonido, volumen } = leerActuales();
    if (!sonido) return;
    const ahora = performance.now();
    if (!puedeSonar(ultimoMs, ahora)) return;
    const ctx = obtenerContexto();
    if (ctx === null) return;
    ultimoMs = ahora;
    for (const { desdeHz, hastaHz, duracion, volumen: ganMax, ataque, retraso } of tonosDeSonido(id, volumen)) {
      const t0 = ctx.currentTime + retraso;
      const osc = ctx.createOscillator();
      const ganancia = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(desdeHz, t0);
      osc.frequency.exponentialRampToValueAtTime(hastaHz, t0 + duracion);
      // Envolvente sin clics: de casi cero sube en el ataque y cae exponencialmente a casi cero antes de parar.
      ganancia.gain.setValueAtTime(0.0001, t0);
      ganancia.gain.exponentialRampToValueAtTime(ganMax, t0 + ataque);
      ganancia.gain.exponentialRampToValueAtTime(0.0001, t0 + duracion);
      osc.connect(ganancia).connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + duracion + 0.02);
      osc.onended = () => { osc.disconnect(); ganancia.disconnect(); };
    }
  } catch {
    // Sin audio: la pantalla sigue igual.
  }
}
