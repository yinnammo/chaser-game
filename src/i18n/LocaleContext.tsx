import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { MESSAGES, type Locale } from './messages';
import {
  LOCALE_STORAGE_KEY,
  LocaleContext,
  type LocaleContextValue,
} from './useI18n';

function detectInitialLocale(): Locale {
  try {
    const saved = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    if (saved === 'zh-TW' || saved === 'en') {
      return saved;
    }
  } catch {
    // Ignore storage access errors.
  }

  try {
    const navLang = navigator.language || '';
    if (/^zh\b/i.test(navLang)) {
      return 'zh-TW';
    }
  } catch {
    // Fall back to English.
  }

  return 'en';
}

function persistLocale(locale: Locale): void {
  try {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    // Ignore storage write errors.
  }
}

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(detectInitialLocale);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.title = MESSAGES[locale].appTitle;
  }, [locale]);

  const setLocale = useCallback((next: Locale) => {
    persistLocale(next);
    setLocaleState(next);
  }, []);

  const toggleLocale = useCallback(() => {
    setLocaleState((prev) => {
      const next: Locale = prev === 'zh-TW' ? 'en' : 'zh-TW';
      persistLocale(next);
      return next;
    });
  }, []);

  const value = useMemo<LocaleContextValue>(
    () => ({
      locale,
      t: MESSAGES[locale],
      setLocale,
      toggleLocale,
    }),
    [locale, setLocale, toggleLocale],
  );

  return (
    <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>
  );
}
