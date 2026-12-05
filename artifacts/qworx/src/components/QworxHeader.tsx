import { Link, useNavigate } from "@tanstack/react-router";
import { createContext, useContext, useState, type ReactNode } from "react";
import {
  BarChart3,
  Bell,
  Boxes,
  BriefcaseBusiness,
  Link2,
  Menu,
  MessageCircle,
  Plus,
  Search,
  House,
  Settings,
  ShoppingBag,
  UserRound,
  QrCode,
  ImagePlus,
  Scissors,
  ClipboardList,
  Ruler,
  Truck,
} from "lucide-react";

import { AccountDrawerActions } from "@/components/AccountDrawerActions";
import type { FeedFilter } from "@/components/ProfessionalFeed";
import { QworxContentComposer, type QworxComposerMode } from "@/components/QworxContentComposer";
import { TransportBooking } from "@/components/TransportBooking";
import { profileImageUrl } from "@/components/ProfileEditor";
import { useScrollVisibility } from "@/hooks/useScrollVisibility";
import { useI18n } from "@/lib/i18n";
import { useQworxNotifications, useQworxState } from "@/lib/qworx";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const logoSrc = `${import.meta.env.BASE_URL}qworx-header.svg`;
const FeedFilterContext = createContext<{
  feedFilter: FeedFilter;
  setFeedFilter: (filter: FeedFilter) => void;
} | null>(null);
const DrawerContext = createContext<{
  openDrawer: () => void;
  drawerOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
} | null>(null);

export function QworxHeaderProvider({ children }: { children: ReactNode }) {
  const [feedFilter, setFeedFilter] = useState<FeedFilter>("all");
  const [drawerOpen, setDrawerOpen] = useState(false);
  return (
    <FeedFilterContext.Provider value={{ feedFilter, setFeedFilter }}>
      <DrawerContext.Provider
        value={{ openDrawer: () => setDrawerOpen(true), drawerOpen, setDrawerOpen }}
      >
        {children}
      </DrawerContext.Provider>
    </FeedFilterContext.Provider>
  );
}

export function useOpenQworxDrawer() {
  const context = useContext(DrawerContext);
  if (!context) throw new Error("useOpenQworxDrawer must be used inside QworxHeaderProvider");
  return context.openDrawer;
}

export function useQworxFeedFilter() {
  const context = useContext(FeedFilterContext);
  if (!context) throw new Error("useQworxFeedFilter must be used inside QworxHeaderProvider");
  return context;
}

export function QworxHeader({ hidden = false }: { hidden?: boolean }) {
  const { t, dir } = useI18n();
  const { state } = useQworxState();
  const { notifications } = useQworxNotifications();
  const navigate = useNavigate();
  const visible = useScrollVisibility();
  const drawerContext = useContext(DrawerContext);
  if (!drawerContext) throw new Error("QworxHeader must be used inside QworxHeaderProvider");
  const { openDrawer, drawerOpen, setDrawerOpen } = drawerContext;
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const [composerMode, setComposerMode] = useState<QworxComposerMode | null>(null);
  const [transportBookingOpen, setTransportBookingOpen] = useState(false);
  const [followedRole, setFollowedRole] = useState("supplier");
  const [showStats, setShowStats] = useState(false);
  const isOwner = state?.profile?.role === "workshopOwner";
  const isSupplier = state?.profile?.role === "supplier";
  const isWorker = state?.profile?.role === "worker";
  const isSewing = state?.profile?.role === "sewing";
  const isTransporter = state?.profile?.role === "transporter";
  const isShowroom = state?.profile?.role === "showroom";
  const unreadCount = notifications.filter((notification) => !notification.readAt).length;
  const followedRoles = [
    { id: "supplier", label: "الموردون" },
    { id: "worker", label: "الحرفيون" },
    { id: "transporter", label: "النقل" },
    { id: "showroom", label: "المعارض" },
    { id: "workshops", label: "الورش" },
  ];
  const selectedFollowed = (state?.followingProfiles ?? []).filter((profile) =>
    followedRole === "workshops"
      ? profile.role === "workshop" || profile.role === "workshopOwner"
      : profile.role === followedRole,
  );
  const stats = [
    {
      label: "أعمال مفتوحة",
      value: state?.tasks?.filter((task) => task.status !== "completed").length ?? 0,
    },
    { label: "مواد بالمخزون", value: state?.inventory?.length ?? 0 },
    {
      label: "عمال الورشة",
      value:
        state?.relations?.filter((relation) => relation.profile?.role === "worker").length ?? 0,
    },
  ];
  const contentMode = (mode: QworxComposerMode) => {
    setAddMenuOpen(false);
    setComposerMode(mode);
  };

  return (
    <header
      dir="rtl"
      aria-hidden={hidden}
      className={`${hidden ? "hidden" : "sticky top-0"} z-40 bg-[#FFF7ED] pt-[env(safe-area-inset-top)] shadow-[0_2px_8px_rgba(0,0,0,0.08)] transition-transform duration-200 ${hidden ? "" : visible ? "translate-y-0" : "-translate-y-full"}`}
    >
      <div className="mx-auto max-w-md">
        <div dir="ltr" className="flex h-14 items-center justify-between px-3">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setAddMenuOpen(false);
                openDrawer();
              }}
              aria-label="فتح القائمة الجانبية"
              className="flex size-9 shrink-0 items-center justify-center rounded-full text-[#5B3A1E] hover:bg-amber-900/5"
            >
              <Menu className="size-5" />
            </button>
            <Link
              to="/"
              aria-label={t("nav.home")}
              className="inline-flex h-11 shrink-0 items-center"
            >
              <img src={logoSrc} alt="Qworx" className="h-8 w-auto" />
            </Link>
          </div>
          <div
            className="flex items-center gap-1.5 text-[#5B3A1E]"
            role="group"
            aria-label={t("header.actions")}
          >
            {isSupplier ? (
              <Link
                to="/notifications"
                onClick={() => setAddMenuOpen(false)}
                aria-label={t("nav.notifications")}
                data-testid="link-supplier-header-notifications"
                className="relative flex size-9 items-center justify-center rounded-full hover:bg-amber-900/5"
              >
                <Bell className="size-5" />
                {unreadCount > 0 ? (
                  <span className="absolute -end-0.5 -top-0.5 flex min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[9px] font-bold leading-4 text-white">
                    {unreadCount > 99 ? "99+" : unreadCount}
                  </span>
                ) : null}
              </Link>
            ) : (
              <>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setAddMenuOpen((open) => !open)}
                    aria-label={t("header.add")}
                    aria-expanded={addMenuOpen}
                    className="flex size-9 items-center justify-center rounded-full hover:bg-amber-900/5"
                  >
                    <Plus className="size-5" />
                  </button>
                  {addMenuOpen ? (
                    <div
                      className="absolute right-0 top-10 z-50 w-40 rounded-2xl border border-border bg-card p-1.5 shadow-lg"
                      dir={dir}
                    >
                      {(
                        [
                          ["post", "نشر منشور"],
                          ["video", "نشر فيديو مهني"],
                        ] as const
                      ).map(([mode, label]) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => contentMode(mode)}
                          className="block w-full rounded-xl px-3 py-2.5 text-start text-xs font-bold hover:bg-surface"
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>
                <Link
                  to="/search"
                  onClick={() => setAddMenuOpen(false)}
                  aria-label={t("header.search")}
                  className="flex size-9 items-center justify-center rounded-full hover:bg-amber-900/5"
                >
                  <Search className="size-5" />
                </Link>
                <Link
                  to="/messages"
                  onClick={() => setAddMenuOpen(false)}
                  aria-label={t("header.messages")}
                  className="flex size-9 items-center justify-center rounded-full hover:bg-amber-900/5"
                >
                  <MessageCircle className="size-5" />
                </Link>
              </>
            )}
          </div>
        </div>
      </div>

      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent
          side="left"
          dir={dir}
          className="flex h-dvh w-[88vw] max-w-sm flex-col overflow-hidden p-4"
        >
          <SheetHeader className="sr-only">
            <SheetTitle>قائمة Qworx</SheetTitle>
            <SheetDescription>الحسابات المحفوظة وإدارة الورشة</SheetDescription>
          </SheetHeader>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-4">
            <Link
              to={state?.profile?.role === "worker" ? "/artisan/profile" : "/profile"}
              onClick={(event) => {
                setDrawerOpen(false);
                if (isSupplier && state?.profile?.id) {
                  event.preventDefault();
                  void navigate({
                    to: "/suppliers/$supplierId",
                    params: { supplierId: state.profile.id },
                  });
                }
              }}
              className="mt-5 flex items-center gap-3 rounded-2xl bg-surface p-3"
            >
              {state?.profile?.avatarUrl ? (
                <img
                  src={profileImageUrl(state.profile.avatarUrl)}
                  alt=""
                  className="size-12 rounded-full object-cover"
                />
              ) : (
                <span className="flex size-12 items-center justify-center rounded-full bg-background">
                  <UserRound className="size-5" />
                </span>
              )}
              <span className="min-w-0">
                <span className="block truncate text-sm font-extrabold">
                  {(isSupplier && state?.profile?.storeName) ||
                    state?.profile?.name ||
                    "حساب Qworx"}
                </span>
                <span className="block text-xs text-muted-foreground">
                  {state?.profile?.role ?? "الملف الشخصي"}
                </span>
              </span>
            </Link>

            <section className="mt-6">
              <h2 className="text-sm font-extrabold">الحسابات التي تتابعها</h2>
              <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
                {followedRoles.map((role) => (
                  <button
                    key={role.id}
                    type="button"
                    onClick={() => setFollowedRole(role.id)}
                    aria-pressed={followedRole === role.id}
                    className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-bold ${followedRole === role.id ? "bg-foreground text-background" : "bg-surface text-foreground"}`}
                  >
                    {role.label}
                  </button>
                ))}
              </div>
              {selectedFollowed.length ? (
                <div className="mt-3 flex gap-3 overflow-x-auto pb-2">
                  {selectedFollowed.map((profile) => (
                    <Link
                      key={profile.id}
                      to="/messages"
                      search={{ profileId: profile.id }}
                      onClick={() => setDrawerOpen(false)}
                      className="flex w-[72px] shrink-0 flex-col items-center gap-1.5"
                    >
                      {profile.avatarUrl ? (
                        <img
                          src={profileImageUrl(profile.avatarUrl)}
                          alt=""
                          className="size-12 rounded-full object-cover"
                        />
                      ) : (
                        <span className="flex size-12 items-center justify-center rounded-full bg-surface">
                          <UserRound className="size-5" />
                        </span>
                      )}
                      <span className="w-full truncate text-center text-[10px] font-semibold">
                        {profile.name}
                      </span>
                    </Link>
                  ))}
                </div>
              ) : (
                <p className="mt-3 rounded-xl bg-surface px-3 py-2.5 text-xs text-muted-foreground">
                  لا توجد حسابات متابَعة في هذا القسم بعد.
                </p>
              )}
            </section>

            {["supplier", "workshopOwner", "sewing", "showroom"].includes(
              state?.profile?.role ?? "",
            ) ? (
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  setTransportBookingOpen(true);
                }}
                data-testid="link-drawer-request-transporter"
                className="mt-5 flex min-h-12 w-full items-center gap-3 rounded-2xl bg-primary px-4 text-start text-sm font-extrabold text-primary-foreground"
              >
                <Truck className="size-5" /> طلب ناقل
              </button>
            ) : null}

            {isTransporter ? (
              <section className="mt-6 space-y-1.5" data-testid="section-transporter-drawer">
                <h2 className="mb-2 text-sm font-extrabold">عمليات النقل</h2>
                <Link
                  to="/transporter/trips"
                  onClick={() => setDrawerOpen(false)}
                  data-testid="link-transporter-drawer-home"
                  className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold hover:bg-surface"
                >
                  <Truck className="size-4" /> الرئيسية · سوق الرحلات
                </Link>
                <Link
                  to="/transporter/trips"
                  search={{ view: "ledger" }}
                  onClick={() => setDrawerOpen(false)}
                  data-testid="link-transporter-drawer-ledger"
                  className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold hover:bg-surface"
                >
                  <BarChart3 className="size-4" /> سجل الرحلات والتحصيل
                </Link>
                <Link
                  to="/profile"
                  onClick={() => setDrawerOpen(false)}
                  data-testid="link-transporter-drawer-private-code"
                  className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold hover:bg-surface"
                >
                  <QrCode className="size-4" /> الرمز الخاص والتوفر
                </Link>
                <Link
                  to="/support"
                  onClick={() => setDrawerOpen(false)}
                  data-testid="link-transporter-drawer-support"
                  className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold hover:bg-surface"
                >
                  <MessageCircle className="size-4" /> الدعم
                </Link>
              </section>
            ) : isOwner ? (
              <section className="mt-6 space-y-2">
                <h2 className="mb-2 text-sm font-extrabold">إدارة الورشة</h2>
                <Link
                  to="/management"
                  onClick={() => setDrawerOpen(false)}
                  className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold hover:bg-surface"
                >
                  <BriefcaseBusiness className="size-4" /> إدارة الورشة
                </Link>
                <button
                  type="button"
                  onClick={() => setShowStats((value) => !value)}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-start text-sm font-semibold hover:bg-surface"
                >
                  <BarChart3 className="size-4" /> الإحصائيات السريعة
                </button>
                {showStats ? (
                  <div className="grid grid-cols-3 gap-2 rounded-xl bg-surface p-2">
                    {stats.map((stat) => (
                      <div key={stat.label} className="text-center">
                        <strong className="block text-sm">{stat.value}</strong>
                        <span className="text-[9px] text-muted-foreground">{stat.label}</span>
                      </div>
                    ))}
                  </div>
                ) : null}
                <Link
                  to="/management/inventory"
                  onClick={() => setDrawerOpen(false)}
                  className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold hover:bg-surface"
                >
                  <Boxes className="size-4" /> إدارة المخزون
                </Link>
                <Link
                  to="/management/orders"
                  onClick={() => setDrawerOpen(false)}
                  className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold hover:bg-surface"
                >
                  <ShoppingBag className="size-4" /> سجل الطلبيات
                </Link>
                <Link
                  to="/management/models"
                  onClick={() => {
                    window.sessionStorage.setItem("qworx.open-salon-calculator", "true");
                    setDrawerOpen(false);
                  }}
                  data-testid="link-owner-drawer-size-calculator"
                  className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold hover:bg-surface"
                >
                  <Ruler className="size-4" /> حاسبة المقاسات
                </Link>
                <Link
                  to="/support"
                  onClick={() => setDrawerOpen(false)}
                  className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold hover:bg-surface"
                >
                  <MessageCircle className="size-4" /> الدعم الفني
                </Link>
              </section>
            ) : isWorker ? (
              <section className="mt-6 space-y-1.5">
                <h2 className="mb-2 text-sm font-extrabold">أدوات الحرفي</h2>
                <Link
                  to="/workshop-market"
                  onClick={() => setDrawerOpen(false)}
                  data-testid="link-artisan-drawer-market"
                  className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold hover:bg-surface"
                >
                  <BriefcaseBusiness className="size-4" /> سوق العمل
                </Link>
                <Link
                  to="/artisan/join"
                  onClick={() => setDrawerOpen(false)}
                  data-testid="link-artisan-drawer-join-workshop"
                  className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold hover:bg-surface"
                >
                  <QrCode className="size-4" /> ربط ورشة عبر QR
                </Link>
                <Link
                  to="/artisan/work"
                  onClick={() => setDrawerOpen(false)}
                  data-testid="link-artisan-drawer-work-portfolio"
                  className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold hover:bg-surface"
                >
                  <ImagePlus className="size-4" /> إضافة عمل / معرض أعمالي
                </Link>
                <Link
                  to="/support"
                  onClick={() => setDrawerOpen(false)}
                  data-testid="link-artisan-drawer-support"
                  className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold hover:bg-surface"
                >
                  <MessageCircle className="size-4" /> الدعم الفني
                </Link>
              </section>
            ) : isSewing ? (
              <section className="mt-6 space-y-1.5">
                <h2 className="mb-2 text-sm font-extrabold">أدوات ورشة الخياطة</h2>
                <Link
                  to="/sewing"
                  search={{ tab: "orders" }}
                  onClick={() => setDrawerOpen(false)}
                  data-testid="link-sewing-drawer-orders"
                  className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold hover:bg-surface"
                >
                  <ShoppingBag className="size-4" /> طلبيات الخياطة / سوق العمل
                </Link>
                <Link
                  to="/sewing"
                  search={{ tab: "models" }}
                  onClick={() => setDrawerOpen(false)}
                  data-testid="link-sewing-drawer-catalog"
                  className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold hover:bg-surface"
                >
                  <Scissors className="size-4" /> كتالوج المقاسات
                </Link>
                <Link
                  to="/sewing"
                  search={{ tab: "team" }}
                  onClick={() => setDrawerOpen(false)}
                  data-testid="link-sewing-drawer-team"
                  className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold hover:bg-surface"
                >
                  <QrCode className="size-4" /> ربط العمال والورشات (QR / كود)
                </Link>
                <Link
                  to="/sewing"
                  search={{ tab: "week" }}
                  onClick={() => setDrawerOpen(false)}
                  data-testid="link-sewing-drawer-weekly"
                  className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold hover:bg-surface"
                >
                  <ClipboardList className="size-4" /> الجدول الأسبوعي للعمال
                </Link>
                <Link
                  to="/support"
                  onClick={() => setDrawerOpen(false)}
                  className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold hover:bg-surface"
                >
                  <MessageCircle className="size-4" /> الدعم الفني
                </Link>
              </section>
            ) : isShowroom ? (
              <section className="mt-6 space-y-1.5" data-testid="section-showroom-drawer">
                <h2 className="mb-2 text-sm font-extrabold">إدارة المعرض</h2>
                <Link
                  to="/"
                  onClick={() => setDrawerOpen(false)}
                  data-testid="link-showroom-drawer-home"
                  className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold hover:bg-surface"
                >
                  <House className="size-4" /> العودة إلى الرئيسية
                </Link>
                <Link
                  to="/showroom/orders"
                  onClick={() => setDrawerOpen(false)}
                  data-testid="link-showroom-drawer-orders"
                  className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold hover:bg-surface"
                >
                  <ShoppingBag className="size-4" /> طلباتي والمخزون
                </Link>
              </section>
            ) : isSupplier && state?.profile?.id ? (
              <section className="mt-6 space-y-2">
                <h2 className="mb-2 text-sm font-extrabold">التعامل مع الورش</h2>
                <Link
                  to="/suppliers/$supplierId/manage"
                  params={{ supplierId: state.profile.id }}
                  search={{ tab: "workshops" }}
                  onClick={() => setDrawerOpen(false)}
                  data-testid="link-supplier-drawer-link-workshop"
                  className="flex items-center gap-3 rounded-2xl bg-[#5B3A1E] px-4 py-3.5 text-sm font-extrabold text-white shadow-sm hover:bg-[#4A2E17]"
                >
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white/15">
                    <Link2 className="size-5" />
                  </span>
                  <span>
                    <span className="block">ربط ورشة (QR / كود)</span>
                    <span className="mt-0.5 block text-[10px] font-medium text-white/75">
                      فواتير ومخزون وديون مشتركة
                    </span>
                  </span>
                </Link>
                <Link
                  to="/support"
                  onClick={() => setDrawerOpen(false)}
                  className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold hover:bg-surface"
                >
                  <MessageCircle className="size-4" /> الدعم الفني
                </Link>
              </section>
            ) : (
              <Link
                to="/support"
                onClick={() => setDrawerOpen(false)}
                className="mt-6 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold hover:bg-surface"
              >
                <MessageCircle className="size-4" /> الدعم الفني
              </Link>
            )}
            <Link
              to="/settings"
              onClick={() => setDrawerOpen(false)}
              data-testid="link-drawer-settings"
              className="mt-4 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold hover:bg-surface"
            >
              <Settings className="size-4" /> الإعدادات
            </Link>
            {isShowroom ? (
              <Link
                to="/support"
                onClick={() => setDrawerOpen(false)}
                data-testid="link-showroom-drawer-support"
                className="mt-1 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold hover:bg-surface"
              >
                <MessageCircle className="size-4" /> الدعم الفني
              </Link>
            ) : null}
          </div>
          <AccountDrawerActions onClose={() => setDrawerOpen(false)} hideHome={isShowroom} />
        </SheetContent>
      </Sheet>
      <Dialog open={transportBookingOpen} onOpenChange={setTransportBookingOpen}>
        <DialogContent dir={dir} className="max-h-[90dvh] max-w-md overflow-y-auto rounded-3xl">
          <DialogHeader className="text-right">
            <DialogTitle>طلب ناقل</DialogTitle>
            <DialogDescription>
              أنشئ طلب نقل يومي أو أسبوعي، أو أرسله مباشرة إلى ناقل موثوق.
            </DialogDescription>
          </DialogHeader>
          <TransportBooking />
        </DialogContent>
      </Dialog>
      {composerMode ? (
        <QworxContentComposer
          mode={composerMode}
          open
          onOpenChange={(open) => !open && setComposerMode(null)}
        />
      ) : null}
    </header>
  );
}
