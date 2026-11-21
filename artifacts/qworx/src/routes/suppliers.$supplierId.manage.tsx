import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";

import { SupplierManagementPanel } from "@/components/SupplierManagementPanel";
import { QworxBottomNav } from "@/components/QworxBottomNav";
import { useI18n } from "@/lib/i18n";
import { useQworxState } from "@/lib/qworx";
import { useSupplierPosts } from "@/lib/supplier-local";
import type { Material } from "@/lib/suppliers";

export const Route = createFileRoute("/suppliers/$supplierId/manage")({
  validateSearch: (search: Record<string, unknown>) => ({
    tab:
      search["tab"] === "posts"
        ? "posts" as const
        : search["tab"] === "workshops"
          ? "workshops" as const
            : search["tab"] === "invoices"
              ? "invoices" as const
              : undefined,
    ...(typeof search["productId"] === "string" ? { productId: search["productId"] } : {}),
  }),
  head: () => ({
    meta: [
      { title: "إدارة المتجر — Qworx" },
      { name: "description", content: "إدارة منتجات المورد والطلبيات والفواتير والحسابات." },
    ],
  }),
  component: SupplierManagementPage,
});

function SupplierManagementPage() {
  const { supplierId } = Route.useParams();
  const { tab, productId } = Route.useSearch();
  const { dir } = useI18n();
  const { state, isLoading, isError, refetch } = useQworxState();
  const { posts, setPosts } = useSupplierPosts(supplierId);
  const ownSupplier = state?.profile?.role === "supplier" && state.profile.id === supplierId;
  const products: Material[] = (state?.supplierProducts ?? [])
    .filter((product) => product.supplierId === supplierId)
    .map((product) => ({
      id: product.id,
      name: product.name,
      category: product.category,
      image: product.mediaUrl,
      availability: product.availability,
      ...(product.unitPrice !== null ? { price: Number(product.unitPrice) } : {}),
      ...(product.specialOfferPrice !== null
        ? { specialOfferPrice: Number(product.specialOfferPrice) }
        : {}),
      priceUnit: product.priceUnit,
      priceHidden: product.priceHidden,
      quantity: Number(product.quantity),
      description: product.description,
      details: product.details,
    }));
  const cloudPosts = state?.posts ?? [];

  if (isLoading && !state) {
    return (
      <div dir={dir} className="min-h-[100dvh] bg-background px-4 pt-8">
        <div className="mx-auto max-w-3xl space-y-4" aria-label="تحميل إدارة المتجر">
          <div className="h-10 w-28 animate-pulse rounded-xl bg-surface" />
          <div className="h-28 animate-pulse rounded-3xl bg-surface" />
          <div className="h-64 animate-pulse rounded-3xl bg-surface" />
        </div>
        <QworxBottomNav active="profile" />
      </div>
    );
  }

  if (isError && !state) {
    return (
      <div dir={dir} className="flex min-h-[100dvh] items-center justify-center bg-background px-5 pb-24">
        <section className="w-full max-w-sm rounded-3xl border border-border bg-card p-6 text-center">
          <h1 className="text-lg font-extrabold">تعذر تحميل إدارة المتجر</h1>
          <p className="mt-2 text-sm text-muted-foreground">تحقق من الاتصال ثم أعد المحاولة.</p>
          <button type="button" onClick={() => void refetch()} className="mt-4 rounded-xl bg-foreground px-4 py-3 text-sm font-bold text-background">إعادة المحاولة</button>
        </section>
        <QworxBottomNav active="profile" />
      </div>
    );
  }

  if (!ownSupplier) {
    return (
      <div dir={dir} className="flex min-h-[100dvh] items-center justify-center bg-background px-5 pb-24">
        <section className="w-full max-w-sm rounded-3xl border border-border bg-card p-6 text-center">
          <h1 className="text-lg font-extrabold">هذه الصفحة لصاحب المتجر فقط</h1>
          <p className="mt-2 text-sm text-muted-foreground">سجّل الدخول بحساب المورد المرتبط بهذا المتجر.</p>
          <Link to="/suppliers/$supplierId" params={{ supplierId }} className="mt-4 inline-flex rounded-xl bg-foreground px-4 py-3 text-sm font-bold text-background">
            <ChevronLeft className="me-2 size-4 rtl:rotate-180" />العودة إلى المتجر
          </Link>
        </section>
        <QworxBottomNav active="profile" />
      </div>
    );
  }

  return (
    <div dir={dir} className="min-h-[100dvh] bg-background">
      <SupplierManagementPanel
        business={{ id: supplierId }}
        initialTab={tab === "posts" ? "posts" : tab === "workshops" ? "workshops" : tab === "invoices" ? "invoices" : "products"}
        {...(productId ? { initialInvoiceProductId: productId } : {})}
        products={products}
        posts={posts}
        cloudPosts={cloudPosts}
        onPostsChange={setPosts}
      />
      <QworxBottomNav active="profile" />
    </div>
  );
}
