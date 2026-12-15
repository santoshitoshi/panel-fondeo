import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = { title: 'Panel de Fondeo' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es-PR">
      <body>{children}</body>
    </html>
  );
}
