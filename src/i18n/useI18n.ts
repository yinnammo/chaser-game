import { createContext, useContext } from 'react';
import type { Locale, Messages } from './messages';

export const LOCALE_STORAGE_KEY = 'chaser:v1:locale';

export interface LocaleContextValue {
  readonly locale: Locale;
  readonly t: Messages;
  readonly setLocale: (next: Locale) => void;
  readonly toggleLocale: () => void;
}

export const LocaleContext = createContext<LocaleContextValue | null>(null);

export function useI18n(): LocaleContextValue {
  const ctx = useContext(LocaleContext);
  if (ctx === null) {
    throw new Error('useI18n must be used within a LocaleProvider');
  }
  return ctx;
}
