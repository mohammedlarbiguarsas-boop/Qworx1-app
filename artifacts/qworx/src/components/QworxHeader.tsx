import { Link } from "@tanstack/react-router";
import { MessageCircle, Plus, Search } from "lucide-react";

import { useI18n } from "@/lib/i18n";

const logoSrc = `${import.meta.env.BASE_URL}qworx-header.svg`;

export function QworxHeader() {
  const { t } = useI18n();

  return (
    <header
      dir="rtl"
      className="sticky top-0 z-50 h-14 bg-[#FFF7ED] shadow-[0_2px_8px_rgba(0,0,0,0.08)]"
    >
      <div className="mx-auto flex h-full max-w-md items-center justify-between px-4">
        <Link
          to="/"
          aria-label={t("nav.home")}
          className="inline-flex h-8 shrink-0 items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700 focus-visible:ring-offset-2"
        >
          <img src={logoSrc} alt="Qworx" className="h-8 w-auto" />
        </Link>
        <div className="flex items-center gap-4 text-[#5B3A1E]" role="group" aria-label={t("header.actions")}>
          <span title={t("header.add")} aria-label={t("header.add")}>
            <Plus aria-hidden="true" className="size-5" />
          </span>
          <span title={t("header.search")} aria-label={t("header.search")}>
            <Search aria-hidden="true" className="size-5" />
          </span>
          <span title={t("header.messages")} aria-label={t("header.messages")}>
            <MessageCircle aria-hidden="true" className="size-5" />
          </span>
        </div>
      </div>
    </header>
  );
}
