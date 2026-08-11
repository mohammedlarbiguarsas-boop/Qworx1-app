import { Link } from "@tanstack/react-router";
import { Check } from "lucide-react";

import { locales, localeFlag, localeLabelKey, useI18n } from "@/lib/i18n";

export function LanguageSelector() {
  const { locale, setLocale, t } = useI18n();

  return (
    <div className="rounded-3xl border border-border bg-card p-2 shadow-sm">
      {locales.map((code) => (
        <button
          key={code}
          type="button"
          onClick={() => setLocale(code)}
          className="flex w-full items-center gap-3 rounded-2xl px-4 py-3.5 text-start transition-colors hover:bg-secondary"
        >
          <span className="text-xl leading-none">{localeFlag[code]}</span>
          <span className="flex-1 text-[15px] font-semibold text-foreground">
            {t(localeLabelKey[code])}
          </span>
          {locale === code ? <Check className="size-[18px] text-foreground" /> : null}
        </button>
      ))}
    </div>
  );
}

export function ScreenHeader({ title, backTo }: { title: string; backTo?: string }) {
  const { dir } = useI18n();
  return (
    <header className="flex items-center gap-3 px-6 pb-4 pt-8">
      {backTo ? (
        <Link
          to={backTo}
          className="flex size-9 items-center justify-center rounded-full border border-border text-foreground"
          aria-label={title}
        >
          <span className="text-lg leading-none">{dir === "rtl" ? "→" : "←"}</span>
        </Link>
      ) : null}
      <h1 className="text-2xl font-extrabold tracking-tight text-foreground">{title}</h1>
    </header>
  );
}
