import { useState } from "react";
import { Copy, QrCode, RefreshCw } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";

import { useQworxState } from "@/lib/qworx";

export function TransporterPrivateTools() {
  const { state, action } = useQworxState();
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const profile = state?.profile;
  if (profile?.role !== "transporter") return null;
  const details = profile.profileDetails ?? {};
  const transporterCode = state?.transporterCode;
  const isAvailable = details.availability === "available";
  const toggleAvailability = async () => {
    setError("");
    try {
      await action.mutateAsync({
        data: {
          action: "editProfile",
          data: {
            name: profile.name,
            bio: profile.bio,
            city: profile.city,
            phone: profile.phone,
            avatarUrl: profile.avatarUrl,
            coverUrl: profile.coverUrl,
            specialties: profile.specialties ?? [],
            socialLinks: profile.socialLinks ?? {},
            profileDetails: { ...details, availability: isAvailable ? "busy" : "available" },
          },
        },
      });
    } catch {
      setError("تعذر تحديث حالة التوفر. حاول مجدداً.");
    }
  };
  const generateCode = async () => {
    setError("");
    try {
      await action.mutateAsync({
        data: { action: "generateTransporterCode", data: {} },
      });
    } catch {
      setError("تعذر إنشاء رمز الناقل. حاول مجدداً.");
    }
  };
  const copyCode = async () => {
    if (!transporterCode) return;
    try {
      await navigator.clipboard.writeText(transporterCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setError("تعذر نسخ الرمز؛ حدده وانسخه يدوياً.");
    }
  };
  return (
    <section
      className="space-y-4 rounded-3xl border border-border bg-card p-4"
      data-testid="section-transporter-private-tools"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold text-primary">أدوات خاصة بالحساب</p>
          <h2 className="mt-1 text-sm font-extrabold">إدارة النقل</h2>
          <p className="mt-1 text-[10px] text-muted-foreground">لا تظهر هذه الأدوات للزوار.</p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={isAvailable}
          onClick={() => void toggleAvailability()}
          disabled={action.isPending}
          data-testid="switch-transporter-availability"
          className={`relative h-8 w-14 rounded-full transition-colors ${isAvailable ? "bg-primary" : "bg-muted"}`}
          aria-label="التوفر للنقل"
        >
          <span
            className={`absolute top-1 size-6 rounded-full bg-background transition-transform ${isAvailable ? "start-1" : "start-1 translate-x-6 rtl:-translate-x-6"}`}
          />
        </button>
      </div>
      <p className="text-[10px] text-muted-foreground">
        {isAvailable ? "متاح للنقل الآن" : "ممتلئ أو في رحلة حالياً"}
      </p>
      <div className="rounded-2xl bg-surface p-4">
        <div className="flex items-center gap-2">
          <QrCode className="size-4 text-primary" />
          <h3 className="text-xs font-extrabold">رمز الإسناد المباشر</h3>
        </div>
        {transporterCode ? (
          <div className="mt-3 flex flex-col items-center gap-3 sm:flex-row sm:items-center">
            <div className="rounded-xl bg-background p-3">
              <QRCodeSVG value={transporterCode} size={112} aria-label="رمز QR الخاص بالناقل" />
            </div>
            <div className="min-w-0 text-center sm:text-start">
              <p className="text-[10px] text-muted-foreground">
                شارك الرمز مع ورشة أو مورد لإسناد الرحلات إليك مباشرة.
              </p>
              <code
                className="mt-2 block select-all rounded-lg bg-background px-3 py-2 text-sm font-extrabold"
                dir="ltr"
                data-testid="text-transporter-private-code"
              >
                {transporterCode}
              </code>
              <button
                type="button"
                onClick={() => void copyCode()}
                className="mt-2 inline-flex min-h-9 items-center gap-2 rounded-xl border border-border bg-background px-3 text-[10px] font-bold"
                data-testid="button-copy-transporter-code"
              >
                <Copy className="size-3.5" />
                {copied ? "تم النسخ" : "نسخ الرمز"}
              </button>
            </div>
          </div>
        ) : (
          <p className="mt-2 text-[10px] leading-5 text-muted-foreground">
            أنشئ رمزاً خاصاً لتلقي الطلبات المباشرة. لا يظهر هذا الرمز في ملفك العام.
          </p>
        )}
        {!transporterCode ? (
          <button
            type="button"
            disabled={action.isPending}
            onClick={() => void generateCode()}
            data-testid="button-generate-transporter-code"
            className="mt-3 flex min-h-10 w-full items-center justify-center gap-2 rounded-xl border border-border bg-card text-xs font-bold disabled:opacity-50"
          >
            <RefreshCw className="size-3.5" />
            {action.isPending ? "جارٍ الإنشاء…" : "إنشاء رمز الناقل"}
          </button>
        ) : null}
      </div>
      {error ? (
        <p role="alert" className="text-xs font-semibold text-destructive">
          {error}
        </p>
      ) : null}
    </section>
  );
}
