import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Bookmark, ChevronLeft, MapPin, Trash2 } from "lucide-react";

import { profileImageUrl } from "@/components/ProfileEditor";
import { useI18n } from "@/lib/i18n";
import { getBusiness } from "@/lib/suppliers";
import { useQworxState } from "@/lib/qworx";
import { useSupplierFavorites } from "@/lib/supplier-local";

export const Route = createFileRoute("/suppliers/favorites")({
  component: SupplierFavorites,
});

function SupplierFavorites() {
  const { t, dir } = useI18n();
  const { state } = useQworxState();
  const { favorites, toggleFavorite, ready, isSaving } = useSupplierFavorites();
  const [error, setError] = useState("");
  const categoryLabels: Record<string, string> = {
    fabric: t("supplier.category.fabric"),
    foam: t("supplier.category.foam"),
    wood: t("supplier.category.wood"),
    accessories: t("supplier.category.accessories"),
    general: t("supplier.category.general"),
  };
  const suppliers = favorites.flatMap((id) => {
    const remote = state?.supplierDirectory?.find((supplier) => supplier.id === id);
    if (remote) {
      return [
        {
          id,
          name: remote.storeName || remote.name,
          category: categoryLabels[remote.supplierCategory] ?? t("biz.cat.supplier"),
          city: remote.city,
          avatar: profileImageUrl(remote.avatarUrl),
          demo: false,
        },
      ];
    }

    const business = getBusiness(id);
    if (business?.role !== "supplier" || !business.demoData) return [];
    return [
      {
        id: business.id,
        name: business.name,
        category: t(business.categoryKey),
        city: business.city,
        avatar: business.logo,
        demo: true,
      },
    ];
  });

  return (
    <div dir={dir} className="min-h-screen bg-background">
      <main className="mx-auto max-w-md px-5 pb-20 pt-12 md:max-w-2xl">
        <Link
          to="/"
          aria-label={t("common.back")}
          className="inline-flex size-10 items-center justify-center rounded-full bg-card"
          style={{ boxShadow: "var(--shadow-soft)" }}
        >
          <ChevronLeft className="size-[18px] text-foreground rtl:rotate-180" />
        </Link>

        <header className="mt-6">
          <h1 className="text-[22px] font-extrabold text-foreground">
            {t("supplier.savedSuppliers")}
          </h1>
          <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">
            {t("supplier.syncedFavoritesNote")}
          </p>
        </header>

        {error ? (
          <p
            role="alert"
            className="mt-4 rounded-xl bg-destructive/10 p-3 text-sm text-destructive"
          >
            {error}
          </p>
        ) : null}

        {!ready ? (
          <p className="mt-6 rounded-2xl bg-card p-4 text-sm text-muted-foreground">
            {t("supplier.loadingSaved")}
          </p>
        ) : suppliers.length ? (
          <div className="mt-5 space-y-3">
            {suppliers.map((supplier) => (
              <article
                key={supplier.id}
                className="flex items-center gap-3 rounded-3xl bg-card p-4"
                style={{ boxShadow: "var(--shadow-soft)" }}
              >
                <Link
                  to="/suppliers/$supplierId"
                  params={{ supplierId: supplier.id }}
                  className="flex min-w-0 flex-1 items-center gap-3"
                >
                  {supplier.avatar ? (
                    <img
                      src={supplier.avatar}
                      alt={supplier.name}
                      className="size-14 shrink-0 rounded-2xl object-cover"
                    />
                  ) : (
                    <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-surface text-lg font-extrabold">
                      {supplier.name.slice(0, 1)}
                    </span>
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-[14px] font-extrabold text-foreground">
                      {supplier.name}
                    </p>
                    <p className="mt-0.5 truncate text-[11.5px] font-medium text-muted-foreground">
                      {supplier.category}
                    </p>
                    <p className="mt-1 flex items-center gap-1 text-[11px] text-muted-foreground">
                      <MapPin className="size-3" />
                      {supplier.city}
                    </p>
                    {supplier.demo ? (
                      <span className="mt-1 inline-block rounded-full bg-surface px-2 py-0.5 text-[9px] font-semibold text-muted-foreground">
                        {t("supplier.demoDataBadge")}
                      </span>
                    ) : null}
                  </div>
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setError("");
                    void toggleFavorite(supplier.id).catch(() =>
                      setError("تعذر إزالة المورد من المحفوظات. حاول مجدداً."),
                    );
                  }}
                  disabled={!ready || isSaving}
                  aria-label={t("supplier.removeFavorite")}
                  data-testid={`button-remove-supplier-favorite-${supplier.id}`}
                  className="flex size-10 shrink-0 items-center justify-center rounded-full bg-surface text-secondary-foreground"
                >
                  <Trash2 className="size-4" />
                </button>
              </article>
            ))}
          </div>
        ) : (
          <div
            className="mt-6 rounded-3xl bg-card px-5 py-8 text-center"
            style={{ boxShadow: "var(--shadow-soft)" }}
          >
            <Bookmark className="mx-auto size-7 text-muted-foreground" />
            <p className="mt-3 text-[13px] font-semibold text-secondary-foreground">
              {t("supplier.emptyFavorites")}
            </p>
            <Link
              to="/suppliers/$supplierId"
              params={{ supplierId: "messaoud" }}
              className="mt-4 inline-flex rounded-full bg-foreground px-4 py-2.5 text-[12px] font-bold text-background"
            >
              {t("supplier.browseSuppliers")}
            </Link>
          </div>
        )}
      </main>
    </div>
  );
}
