import { Link, useRouterState } from "@tanstack/react-router";
import { createContext, useContext, useState, type ReactNode } from "react";
import { MessageCircle, Plus, Search } from "lucide-react";

import { FeedQuickFilters, type FeedFilter } from "@/components/ProfessionalFeed";
import { useI18n } from "@/lib/i18n";

const logoSrc = `${import.meta.env.BASE_URL}qworx-header.svg`;
const FeedFilterContext = createContext<{
  feedFilter: FeedFilter;
  setFeedFilter: (filter: FeedFilter) => void;
} | null>(null);

export function QworxHeaderProvider({ children }: { children: ReactNode }) {
  const [feedFilter, setFeedFilter] = useState<FeedFilter>("all");
  return (
    <FeedFilterContext.Provider value={{ feedFilter, setFeedFilter }}>
      {children}
    </FeedFilterContext.Provider>
  );
}

export function useQworxFeedFilter() {
  const context = useContext(FeedFilterContext);
  if (!context) throw new Error("useQworxFeedFilter must be used inside QworxHeaderProvider");
  return context;
}

export function QworxHeader() {
  const { t, dir } = useI18n();
  const { feedFilter, setFeedFilter } = useQworxFeedFilter();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const showFeedFilters = pathname === "/" || pathname === "/artisan" || pathname === "/artisan/";

  return (
    <header
      dir="rtl"
      className="sticky top-0 z-50 bg-[#FFF7ED] shadow-[0_2px_8px_rgba(0,0,0,0.08)]"
    >
      <div className="mx-auto max-w-md">
        <div className="flex h-14 items-center justify-between px-4">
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
        {showFeedFilters ? (
          <div className="px-3 pb-1" dir={dir}>
            <FeedQuickFilters value={feedFilter} onChange={setFeedFilter} />
          </div>
        ) : null}
      </div>
    </header>
  );
}
