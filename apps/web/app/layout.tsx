import type { ReactNode } from 'react';
import type { Metadata } from 'next';
import './globals.css';
import { LanguageProvider } from '@/components/providers';

export const metadata: Metadata = {
  title: 'Kaho Game API — Oyun verisi için tek API.',
  description: 'Geliştiriciler için açık kaynak oyun verisi API platformu.',
  icons: {
    icon: '/icon.svg',
    shortcut: '/icon.svg',
    apple: '/icon.svg'
  }
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return <html lang="tr"><body><LanguageProvider>{children}</LanguageProvider></body></html>;
}
