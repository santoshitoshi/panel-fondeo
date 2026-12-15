// "Pop" de burbuja con Web Audio, sin archivos de audio (D73). Solo en el navegador. Cualquier fallo se ignora: el sonido nunca rompe la pantalla.
import { PARAMETROS_POP, puedeSonar, type TipoPop } from '../../core/sonido.ts';

let contexto: AudioContext | null = null;
let ultimoMs: number | null = null;

/** El AudioContext se crea recién acá, y esto solo se llama desde un gesto del usuario (clic, soltar, tecla): así el navegador lo permite. */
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

export function reproducirPop(tipo: TipoPop): void {
  try {
    const ahora = performance.now();
    if (!puedeSonar(ultimoMs, ahora)) return;
    const ctx = obtenerContexto();
    if (ctx === null) return;
    ultimoMs = ahora;
    const { desdeHz, hastaHz, duracion, volumen, ataque } = PARAMETROS_POP[tipo];
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const ganancia = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(desdeHz, t0);
    osc.frequency.exponentialRampToValueAtTime(hastaHz, t0 + duracion);
    // Envolvente sin clics: de casi cero sube en el ataque y cae exponencialmente a casi cero antes de parar.
    ganancia.gain.setValueAtTime(0.0001, t0);
    ganancia.gain.exponentialRampToValueAtTime(volumen, t0 + ataque);
    ganancia.gain.exponentialRampToValueAtTime(0.0001, t0 + duracion);
    osc.connect(ganancia).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + duracion + 0.02);
    osc.onended = () => { osc.disconnect(); ganancia.disconnect(); };
  } catch {
    // Sin audio: la edición sigue igual.
  }
}
