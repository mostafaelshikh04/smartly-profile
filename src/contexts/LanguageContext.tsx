import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Language } from '../types/models';
import { getTranslations, type TranslationSet } from '../utils/i18n';

interface LanguageContextValue {
  language: Language;
  dir: 'ltr' | 'rtl';
  t: TranslationSet;
  setLanguage: (lang: Language) => void;
  toggleLanguage: () => void;
}

const STORAGE_KEY = 'smartly_tech_lang';

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === 'ar' || saved === 'en') return saved;
    } catch {
      // Storage can be blocked; fall through to the browser language.
    }
    // First visit: an Arabic browser gets the Arabic UI without hunting for the toggle.
    const browserLanguage = typeof navigator !== 'undefined' ? navigator.language || '' : '';
    return browserLanguage.toLowerCase().startsWith('ar') ? 'ar' : 'en';
  });

  const dir = language === 'ar' ? 'rtl' : 'ltr';

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = dir;
    try {
      window.localStorage.setItem(STORAGE_KEY, language);
    } catch {
      // Ignore storage failures in restricted contexts
    }
  }, [language, dir]);

  const setLanguage = (lang: Language) => setLanguageState(lang);
  const toggleLanguage = () => setLanguageState((prev) => (prev === 'en' ? 'ar' : 'en'));

  return (
    <LanguageContext.Provider
      value={{
        language,
        dir,
        t: getTranslations(language) as TranslationSet,
        setLanguage,
        toggleLanguage,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used inside LanguageProvider');
  }
  return ctx;
}
