import React, { createContext, useContext, useState } from 'react';
import { t, type Locale, type TranslationKey } from '@alertforest/shared';

const LocaleContext = createContext<{ locale: Locale; setLocale: (l: Locale) => void; tr: (k: TranslationKey) => string }>({
  locale: 'id', setLocale: () => {}, tr: (k) => t('id', k),
});
export function LocaleProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocale] = useState<Locale>('id');
  return <LocaleContext.Provider value={{ locale, setLocale, tr: (k) => t(locale, k) }}>{children}</LocaleContext.Provider>;
}
export const useLocale = () => useContext(LocaleContext);
