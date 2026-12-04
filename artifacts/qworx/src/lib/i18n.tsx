import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import en from "@/locales/en.json";
import fr from "@/locales/fr.json";
import ar from "@/locales/ar.json";

export type Locale = "en" | "fr" | "ar";

export const locales: Locale[] = ["ar", "fr", "en"];

export const translations: Record<Locale, Record<string, string>> = { en, fr, ar };

export type TranslationKey = keyof typeof en;

export const localeLabelKey: Record<Locale, TranslationKey> = {
  en: "language.en",
  fr: "language.fr",
  ar: "language.ar",
};

export const localeFlag: Record<Locale, string> = { en: "🇬🇧", fr: "🇫🇷", ar: "🇸🇦" };

const STORAGE_KEY = "qworx.locale";

const localeTags: Record<Locale, string> = {
  en: "en-US-u-nu-latn",
  fr: "fr-FR-u-nu-latn",
  ar: "ar-DZ-u-nu-latn",
};

function isLocale(value: string | null | undefined): value is Locale {
  return value === "en" || value === "fr" || value === "ar";
}

type I18nValue = {
  locale: Locale;
  setLocale: (l: Locale) => void;
  dir: "ltr" | "rtl";
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string;
  formatDate: (date: Date) => string;
};

const fallbackI18nValue: I18nValue = {
  locale: "ar",
  setLocale: () => undefined,
  dir: "rtl",
  t: (key, vars) => {
    let value = (translations.ar as Record<string, string>)[key] ?? key;
    if (vars) {
      for (const [name, replacement] of Object.entries(vars)) {
        value = value.replace(`{${name}}`, String(replacement));
      }
    }
    return value;
  },
  formatDate: (date) =>
    new Intl.DateTimeFormat(localeTags.ar, {
      weekday: "long",
      day: "numeric",
      month: "long",
    }).format(date),
};

const I18nContext = createContext<I18nValue>(fallbackI18nValue);

export function I18nProvider({
  children,
  defaultLocale = "ar",
}: {
  children: ReactNode;
  defaultLocale?: Locale;
}) {
  const [locale, setLocaleState] = useState<Locale>(defaultLocale);

  // Arabic is the product default; only an explicit saved choice overrides it.
  useEffect(() => {
    const stored = typeof localStorage !== "undefined" ? localStorage.getItem(STORAGE_KEY) : null;
    setLocaleState(isLocale(stored) ? stored : defaultLocale);
  }, [defaultLocale]);

  const dir = locale === "ar" ? "rtl" : "ltr";

  useEffect(() => {
    if (typeof document === "undefined") return;
    document.documentElement.lang = localeTags[locale];
    document.documentElement.dir = dir;
  }, [locale, dir]);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* storage unavailable */
    }
  }, []);

  const t = useCallback(
    (key: TranslationKey, vars?: Record<string, string | number>) => {
      const dict = translations[locale];
      let value = dict[key] ?? (translations.en as Record<string, string>)[key] ?? key;
      if (vars) {
        for (const [k, v] of Object.entries(vars)) {
          value = value.replace(`{${k}}`, String(v));
        }
      }
      return value;
    },
    [locale],
  );

  const formatDate = useCallback(
    (date: Date) =>
      new Intl.DateTimeFormat(localeTags[locale], {
        weekday: "long",
        day: "numeric",
        month: "long",
      }).format(date),
    [locale],
  );

  const value = useMemo<I18nValue>(
    () => ({ locale, setLocale, dir, t, formatDate }),
    [locale, setLocale, dir, t, formatDate],
  );

  return (
    <I18nContext.Provider value={value}>
      <div dir={dir} lang={localeTags[locale]}>
        {children}
      </div>
    </I18nContext.Provider>
  );
}

export function useI18n() {
  return useContext(I18nContext);
}
