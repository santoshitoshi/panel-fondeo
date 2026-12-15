import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';
import { CLAVE_PREFERENCIAS } from '../core/preferencias.ts';

// Pone la escala de letra antes de pintar, para que no haya un salto al cargar (D78). Falla en silencio.
const GUION_ESCALA = `try{var p=JSON.parse(localStorage.getItem(${JSON.stringify(CLAVE_PREFERENCIAS)}));if(p&&(p.letra==='grande'||p.letra==='muy-grande'))document.documentElement.dataset.letra=p.letra}catch(e){}`;

export const metadata: Metadata = { title: 'Panel de Fondeo' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es-PR" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: GUION_ESCALA }} /></head>
      <body>{children}</body>
    </html>
  );
}
