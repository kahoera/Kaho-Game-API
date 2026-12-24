"use client";
import { Languages } from 'lucide-react';
import { useLanguage } from './providers';
export function LanguageSwitch() {
  const { language, toggleLanguage } = useLanguage();
  return <button className="language-button" onClick={toggleLanguage} type="button" aria-label="Switch language"><Languages size={15}/>{language === 'en' ? 'EN' : 'TR'}</button>;
}
