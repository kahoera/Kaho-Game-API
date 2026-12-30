import type { ReactNode } from 'react';
"use client";
import { createContext, useContext, useEffect, useMemo, useState } from 'react';
type Language = 'en' | 'tr';
type LanguageContextValue = { language: Language; setLanguage: (language: Language) => void; toggleLanguage: () => void };
const LanguageContext = createContext<LanguageContextValue | null>(null);
export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>('tr');
  useEffect(() => {
    const saved = window.localStorage.getItem('kaho-language-v2');
    if (saved === 'en' || saved === 'tr') setLanguageState(saved);
  }, []);
  useEffect(() => { document.documentElement.lang = language; }, [language]);
  const value = useMemo<LanguageContextValue>(() => ({
    language,
    setLanguage: (next) => { setLanguageState(next); window.localStorage.setItem('kaho-language-v2', next); },
    toggleLanguage: () => {
      const next = language === 'en' ? 'tr' : 'en';
      setLanguageState(next);
      window.localStorage.setItem('kaho-language-v2', next);
    }
  }), [language]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}
export function useLanguage() {
  const value = useContext(LanguageContext);
  if (!value) throw new Error('useLanguage must be used within LanguageProvider');
  return value;
}
