"use client";
import { Languages } from 'lucide-react';
import { useLanguage } from './providers';
export function LanguageSwitch() {
  const { language, toggleLanguage } = useLanguage();
  const nextLabel = language === 'tr' ? 'Switch to English' : 'Türkçeye geç';
  return <button className="language-button" onClick={toggleLanguage} type="button" aria-label={nextLabel} title={nextLabel}>
    <Languages size={15}/>{language === 'en' ? 'EN' : 'TR'}
  </button>;
}
