import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ChevronLeft, Check, Phone, MapPin } from "lucide-react";

import { useI18n } from "@/lib/i18n";
import { getOrder, stageColor, stageKey, stageOrder, type Order } from "@/lib/orders";

export const Route = createFileRoute("/orders/$orderId")({
  head: () => ({
    meta: [
      { title: "Order Details — Qworx" },
      {
        name: "description",
        content:
          "See the current production stage, timeline, order information and assigned worker for a single workshop order.",
      },
      { property: "og:title", content: "Order Details — Qworx" },
      {
        property: "og:description",
        content: "Current stage, production timeline and customer details for a workshop order.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ params }) => {
    const order = getOrder(params.orderId);
    if (!order) throw notFound();
    return { order };
  },
  component: OrderDetails,
});

function OrderDetails() {
  const order = Route.useLoaderData().order as Order;
  const { t, dir } = useI18n();
  const currentIndex = stageOrder.indexOf(order.stage);

  const info: [string, string][] = [
    [t("order.customer"), order.customer],
    [t("order.phone"), order.phone],
    [t("order.model"), order.sofa],
    [t("order.seats"), String(order.seats)],
    [t("order.fabric"), t(order.fabricKey)],
    [t("order.color"), t(order.colorKey)],
    [t("order.deposit"), order.deposit],
    [t("order.deliveryDate"), order.deliveryDate],
  ];

  return (
    <div dir={dir} className="min-h-screen bg-background">
      <main className="mx-auto max-w-md px-5 pt-14 pb-32">
        <Link
          to="/"
          aria-label={t("order.back")}
          className="flex size-11 items-center justify-center rounded-full bg-card transition-transform active:scale-95"
          style={{ boxShadow: "var(--shadow-soft)" }}
        >
          <ChevronLeft className="size-[18px] text-foreground rtl:rotate-180" />
        </Link>

        <header className="mt-5">
          <h1 className="text-[28px] font-extrabold text-foreground">{order.sofa}</h1>
          <p className="mt-1 text-[14px] font-medium text-secondary-foreground">{order.customer}</p>
          <p className="mt-0.5 text-[13px] text-muted-foreground">{order.deliveryDate}</p>
        </header>

        <section
          className="mt-7 rounded-3xl bg-card px-6 py-8 text-center"
          style={{ boxShadow: "var(--shadow-lift)" }}
        >
          <p className="text-[12px] font-semibold uppercase tracking-wide text-muted-foreground">
            {t("order.currentStage")}
          </p>
          <div className="mt-4 flex items-center justify-center gap-3">
            <span className={`size-3.5 rounded-full ${stageColor[order.stage]}`} />
            <span className="text-[30px] font-extrabold text-foreground">
              {t(stageKey[order.stage])}
            </span>
          </div>
        </section>

        <section className="mt-10">
          <h2 className="text-[17px] font-bold text-foreground">{t("order.timeline")}</h2>
          <ol className="mt-4 space-y-0">
            {stageOrder.map((stage, i) => {
              const done = i < currentIndex;
              const current = i === currentIndex;
              return (
                <li key={stage} className="flex gap-3.5">
                  <div className="flex flex-col items-center">
                    <span
                      className={`flex size-7 items-center justify-center rounded-full transition-colors duration-300 ${
                        done
                          ? "bg-stage-ready"
                          : current
                            ? stageColor[stage]
                            : "bg-surface border border-border"
                      }`}
                    >
                      {done ? (
                        <Check className="size-4 text-card" />
                      ) : (
                        <span
                          className={`size-1.5 rounded-full ${current ? "bg-card" : "bg-muted-foreground/50"}`}
                        />
                      )}
                    </span>
                    {i < stageOrder.length - 1 && (
                      <span
                        className={`w-px flex-1 ${done ? "bg-stage-ready" : "bg-border"}`}
                        style={{ minHeight: "1.75rem" }}
                      />
                    )}
                  </div>
                  <span
                    className={`pb-6 text-[14.5px] ${
                      current
                        ? "font-bold text-foreground"
                        : done
                          ? "font-medium text-secondary-foreground"
                          : "font-medium text-muted-foreground"
                    }`}
                  >
                    {t(stageKey[stage])}
                  </span>
                </li>
              );
            })}
          </ol>
        </section>

        <section className="mt-4">
          <h2 className="text-[17px] font-bold text-foreground">{t("order.information")}</h2>
          <div
            className="mt-4 rounded-2xl bg-card px-4 py-4"
            style={{ boxShadow: "var(--shadow-soft)" }}
          >
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3.5">
              {info.map(([label, value]) => (
                <div key={label}>
                  <dt className="text-[11px] font-medium text-muted-foreground">{label}</dt>
                  <dd className="mt-0.5 text-[13.5px] font-semibold text-foreground">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section className="mt-10">
          <h2 className="text-[17px] font-bold text-foreground">{t("order.worker")}</h2>
          <div
            className="mt-4 flex items-center gap-3.5 rounded-2xl bg-card px-4 py-4"
            style={{ boxShadow: "var(--shadow-soft)" }}
          >
            <span className="flex size-11 items-center justify-center rounded-full bg-surface text-[15px] font-bold text-secondary-foreground">
              {order.worker.slice(0, 1)}
            </span>
            <div>
              <p className="text-[14px] font-semibold text-foreground">{order.worker}</p>
              <p className="mt-0.5 text-[12.5px] text-muted-foreground">
                {t(order.workerSpecialityKey)}
              </p>
            </div>
          </div>
        </section>

        <section className="mt-10">
          <h2 className="text-[17px] font-bold text-foreground">{t("order.notes")}</h2>
          <div
            className="mt-4 rounded-2xl bg-card px-4 py-4"
            style={{ boxShadow: "var(--shadow-soft)" }}
          >
            <p
              className={`text-[13.5px] ${order.notes ? "text-foreground" : "text-muted-foreground"}`}
            >
              {order.notes ?? t("order.noNotes")}
            </p>
          </div>
        </section>
      </main>

      <div className="fixed inset-x-0 bottom-0 border-t border-border bg-card/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-md items-center gap-3 px-5 pb-6 pt-3">
          <a
            href={`tel:${order.phone.replace(/\s/g, "")}`}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-primary py-3.5 text-[14px] font-semibold text-primary-foreground transition-opacity active:opacity-80"
          >
            <Phone className="size-4" />
            {t("order.call")}
          </a>
          <a
            href={`https://maps.google.com/?q=${encodeURIComponent(order.address)}`}
            target="_blank"
            rel="noreferrer"
            className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-border bg-card py-3.5 text-[14px] font-semibold text-foreground transition-opacity active:opacity-80"
          >
            <MapPin className="size-4" />
            {t("order.maps")}
          </a>
        </div>
      </div>
    </div>
  );
}
