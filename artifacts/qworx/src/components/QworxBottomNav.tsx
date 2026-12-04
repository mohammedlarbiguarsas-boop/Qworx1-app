import { useNavigate } from "@tanstack/react-router";
import {
  Bell,
  Boxes,
  Clapperboard,
  House,
  ShoppingBag,
  Truck,
  UserRound,
  type LucideIcon,
} from "lucide-react";

import { useI18n } from "@/lib/i18n";
import { useQworxNotifications, useQworxState } from "@/lib/qworx";
import { useScrollVisibility } from "@/hooks/useScrollVisibility";

type NavPath =
  | "/"
  | "/artisan"
  | "/marketplace"
  | "/workshop-market"
  | "/profile"
  | "/artisan/profile"
  | "/reels"
  | "/showroom/orders";
type NavItem = {
  id: "home" | "marketplace" | "ledger" | "reels" | "orders" | "notifications" | "profile";
  to: NavPath | "/transporter/trips" | "/notifications" | "/showroom/orders";
  icon: LucideIcon;
  label: string;
};

export function QworxBottomNav({
  active,
  homeTo = "/",
  marketplaceTo = "/marketplace",
  profileTo = "/profile",
}: {
  active: NavItem["id"];
  homeTo?: "/" | "/artisan";
  marketplaceTo?: "/marketplace" | "/workshop-market";
  profileTo?: "/profile" | "/artisan/profile";
}) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const { notifications } = useQworxNotifications();
  const { state } = useQworxState();
  const visible = useScrollVisibility();
  const isOwner = state?.profile?.role === "workshopOwner" || state?.profile?.role === "sewing";
  const isSupplier = state?.profile?.role === "supplier";
  const isTransporter = state?.profile?.role === "transporter";
  const isShowroom = state?.profile?.role === "showroom";
  const unreadCount = notifications.filter((notification) => !notification.readAt).length;
  const items: NavItem[] = isTransporter
    ? [
        { id: "marketplace", to: "/transporter/trips", icon: Truck, label: t("nav.trips") },
        { id: "ledger", to: "/transporter/trips", icon: Boxes, label: t("nav.tripLedger") },
        { id: "notifications", to: "/notifications", icon: Bell, label: t("nav.notifications") },
        { id: "profile", to: "/profile", icon: UserRound, label: t("nav.profile") },
      ]
    : isShowroom
      ? [
          { id: "home", to: "/", icon: House, label: "الرئيسية" },
          { id: "reels", to: "/reels", icon: Clapperboard, label: "الريلز" },
          {
            id: "orders",
            to: "/showroom/orders",
            icon: ShoppingBag,
            label: t("nav.showroomOrders"),
          },
          { id: "notifications", to: "/notifications", icon: Bell, label: t("nav.notifications") },
          { id: "profile", to: "/profile", icon: UserRound, label: t("nav.profile") },
        ]
      : [
          { id: "home", to: homeTo, icon: House, label: t("nav.home") },
          isOwner
            ? { id: "reels", to: "/reels", icon: Clapperboard, label: t("nav.reels") }
            : { id: "marketplace", to: marketplaceTo, icon: Boxes, label: t("nav.marketplace") },
          { id: "notifications", to: "/notifications", icon: Bell, label: t("nav.notifications") },
          { id: "profile", to: profileTo, icon: UserRound, label: t("nav.profile") },
        ];

  return (
    <nav
      aria-label={t("nav.primary")}
      className={`fixed inset-x-0 bottom-0 z-20 border-t border-border bg-card/95 backdrop-blur-xl transition-transform duration-200 ${visible ? "translate-y-0" : "translate-y-full"}`}
    >
      <div
        className={`mx-auto grid max-w-md gap-1 px-3 pb-[max(0.35rem,env(safe-area-inset-bottom))] pt-1 ${isShowroom ? "grid-cols-5" : "grid-cols-4"}`}
      >
        {items.map(({ id, to, icon: Icon, label }) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              if (id === "profile" && isSupplier && state?.profile?.id) {
                void navigate({
                  to: "/suppliers/$supplierId",
                  params: { supplierId: state.profile.id },
                });
                return;
              }
              if (id === "ledger" && isTransporter) {
                void navigate({ to: "/transporter/trips", search: { view: "ledger" } });
                return;
              }
              void navigate({ to });
            }}
            aria-label={label}
            aria-current={active === id ? "page" : undefined}
            data-testid={`link-qworx-nav-${id}`}
            className={`flex min-h-10 min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 ${
              active === id ? "text-foreground" : "text-muted-foreground"
            } transition-transform duration-100 active:scale-[0.96]`}
          >
            <span
              className={`relative flex size-6 items-center justify-center rounded-lg ${active === id ? "bg-foreground text-background" : ""}`}
            >
              <Icon className="size-4" />
              {id === "notifications" && unreadCount > 0 ? (
                <span className="absolute -end-2 -top-1 flex min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[9px] font-bold leading-4 text-white">
                  {unreadCount > 99 ? "99+" : unreadCount}
                </span>
              ) : null}
            </span>
            <span className="truncate text-[9px] font-bold">{label}</span>
          </button>
        ))}
      </div>
    </nav>
  );
}
