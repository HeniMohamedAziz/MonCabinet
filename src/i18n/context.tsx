import { createContext, useContext, useState, useEffect, type ReactNode } from 'react';
import { dictionaries } from './dictionaries';
import type { Language } from './dictionaries';

type Dictionary = typeof dictionaries.en;
type RecursiveKeyOf<TObj extends object> = {
  [TKey in keyof TObj & (string | number)]: TObj[TKey] extends any[]
    ? `${TKey}`
    : TObj[TKey] extends object
    ? `${TKey}` | `${TKey}.${RecursiveKeyOf<TObj[TKey]>}`
    : `${TKey}`;
}[keyof TObj & (string | number)];

export type TranslationKey = RecursiveKeyOf<Dictionary>;

interface I18nContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: TranslationKey) => string;
}

const I18nContext = createContext<I18nContextType | undefined>(undefined);

const getNestedValue = (obj: any, path: string): string | undefined => {
  return path.split('.').reduce((acc, part) => acc && acc[part], obj) as string | undefined;
};

export const I18nProvider = ({ children }: { children: ReactNode }) => {
  const [language, setLanguageState] = useState<Language>(() => {
    const saved = localStorage.getItem('i18n_lang') as Language;
    return saved && ['en', 'fr', 'ar'].includes(saved) ? saved : 'fr'; // default to French if not set
  });

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    localStorage.setItem('i18n_lang', lang);
  };

  useEffect(() => {
    // Automatically manage UI direction
    document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = language;
  }, [language]);

  const t = (key: TranslationKey): string => {
    const dict = dictionaries[language] || dictionaries.en;
    const translation = getNestedValue(dict, key);
    if (!translation) {
      console.warn(`Translation missing for key: ${key}`);
      return getNestedValue(dictionaries.en, key) || key;
    }
    return translation;
  };

  return (
    <I18nContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </I18nContext.Provider>
  );
};

export const useTranslation = () => {
  const context = useContext(I18nContext);
  if (!context) {
    throw new Error('useTranslation must be used within an I18nProvider');
  }
  return context;
};
