import type { CanalEnvio } from '../../core/envios.ts';
import { Trazos } from './Casilla.tsx';

export const IconoSobre = () => <Trazos><rect x="3.5" y="5.5" width="17" height="13" rx="2.5" /><path d="M4 7.5l8 6 8-6" /></Trazos>;
export const IconoGlobo = () => <Trazos><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.6 2.7 3.9 5.7 3.9 9s-1.3 6.3-3.9 9c-2.6-2.7-3.9-5.7-3.9-9S9.4 5.7 12 3z" /></Trazos>;
export const IconoCandado = () => <Trazos><rect x="5" y="11" width="14" height="9" rx="2.5" /><path d="M8 11V8a4 4 0 018 0v3" /></Trazos>;
export const IconoPersona = () => <Trazos><circle cx="12" cy="8.5" r="3.5" /><path d="M5 20c.8-3.6 3.5-5.5 7-5.5s6.2 1.9 7 5.5" /></Trazos>;
export const IconoPower = () => <Trazos><path d="M12 3.5v8M6.7 7a7.5 7.5 0 1010.6 0" /></Trazos>;
export const IconoReloj = () => <Trazos><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></Trazos>;
export const IconoCheck = () => <Trazos><circle cx="12" cy="12" r="9" /><path d="M8 12.5l2.7 2.7L16 9.8" /></Trazos>;
export const IconoInfo = () => <Trazos><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></Trazos>;
export const IconoBuzon = () => <Trazos><path d="M4 13l2.2-6.5A2 2 0 018.1 5h7.8a2 2 0 011.9 1.5L20 13" /><path d="M4 13v4.5A1.5 1.5 0 005.5 19h13a1.5 1.5 0 001.5-1.5V13h-4.5l-1 2h-5l-1-2z" /></Trazos>;

/** Sobre para Email, globo para WhatsApp. */
export const IconoCanal = ({ canal }: { canal: CanalEnvio }) => (canal === 'email' ? <IconoSobre /> : <IconoGlobo />);
