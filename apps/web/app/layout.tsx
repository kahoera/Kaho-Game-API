import type { ReactNode } from 'react';
import type { Metadata } from 'next';
import './globals.css';
import { LanguageProvider } from '@/components/providers';

export const metadata: Metadata = {
  title: 'Kaho Game API — One API. Multiple Games.',
  description: 'An open-source multi-game API platform for developers.',
  icons: {
    icon: '/icon.svg',
    shortcut: '/icon.svg',
    apple: '/icon.svg'
  }
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return <html lang="en"><body><LanguageProvider>{children}</LanguageProvider></body></html>;
}
