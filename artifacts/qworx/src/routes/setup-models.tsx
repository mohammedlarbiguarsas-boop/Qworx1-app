import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useAuth } from "@clerk/react";
import { ArrowRight, LoaderCircle } from "lucide-react";
import { useForm } from "react-hook-form";

import { Form } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { WesternNumericInput } from "@/components/WesternNumericInput";
import { useQworxState } from "@/lib/qworx";

type WorkshopModelSetup = {
  name: string;
  sofaType: string;
  standardLengthCm: number;
  standardWidthCm: number;
  seatCount: number;
  woodQuantity: number;
  fabricQuantity: number;
  foamQuantity: number;
  glueQuantity: number;
  agrafesQuantity: number;
  laborCost: number;
};

const numericFields: Array<{
  key: keyof WorkshopModelSetup;
  label: string;
  min: number;
  max?: number;
  step?: number;
}> = [
  { key: "standardLengthCm", label: "الطول القياسي (سم)", min: 50, max: 2000 },
  { key: "standardWidthCm", label: "العرض القياسي (سم)", min: 30, max: 2000 },
  { key: "seatCount", label: "عدد المقاعد", min: 1, max: 30 },
  { key: "woodQuantity", label: "استهلاك الخشب (لوح)", min: 0, step: 0.1 },
  { key: "fabricQuantity", label: "استهلاك القماش (متر)", min: 0, step: 0.1 },
  { key: "foamQuantity", label: "استهلاك الإسفنج (لوح)", min: 0, step: 0.1 },
  { key: "glueQuantity", label: "استهلاك الغراء", min: 0, step: 0.1 },
  { key: "agrafesQuantity", label: "استهلاك الدبابيس", min: 0, step: 0.1 },
  { key: "laborCost", label: "تكلفة اليد العاملة (دج)", min: 0, step: 100 },
];

export const Route = createFileRoute("/setup-models")({
  head: () => ({
    meta: [
      { title: "إضافة موديل أولي — Qworx" },
      { name: "description", content: "سجل موديل ورشة أولي أو تخطّ هذه الخطوة وأكمل إلى الصفحة الرئيسية." },
    ],
  }),
  component: WorkshopModelsSetupPage,
});

function WorkshopModelsSetupPage() {
  const navigate = useNavigate();
  const { isLoaded, isSignedIn } = useAuth();
  const { state, action, isLoading } = useQworxState();
  const profile = state?.profile;
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const form = useForm<WorkshopModelSetup>({
    defaultValues: {
      name: "",
      sofaType: "L",
      standardLengthCm: 320,
      standardWidthCm: 240,
      seatCount: 7,
      woodQuantity: 0,
      fabricQuantity: 0,
      foamQuantity: 0,
      glueQuantity: 0,
      agrafesQuantity: 0,
      laborCost: 0,
    },
  });

  useEffect(() => {
    if (isLoaded && !isSignedIn) void navigate({ to: "/onboarding", replace: true });
    if (!isLoading && isSignedIn && profile?.role !== "workshopOwner") {
      void navigate({ to: "/", replace: true });
    }
    if (profile?.profileDetails?.onboardingStage === "complete") {
      void navigate({ to: "/", replace: true });
    }
  }, [isLoaded, isLoading, isSignedIn, navigate, profile]);

  const completeSetup = async () => {
    if (!profile) return;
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
          specialties: profile.specialties,
          profileDetails: { ...(profile.profileDetails ?? {}), onboardingStage: "complete" },
        },
      },
    });
  };

  const saveModel = form.handleSubmit(async (values) => {
    if (!profile) return;
    setSaving(true);
    setError("");
    try {
      await action.mutateAsync({ data: { action: "saveWorkshopModel", data: values } });
      await completeSetup();
      await navigate({ to: "/" });
    } catch {
      setError("تعذر حفظ الموديل. تحقق من القيم والاتصال، ثم حاول مجدداً.");
    } finally {
      setSaving(false);
    }
  });

  const skip = async () => {
    setSaving(true);
    setError("");
    try {
      await completeSetup();
      await navigate({ to: "/" });
    } catch {
      setError("تعذر إكمال الإعداد الآن. حاول مرة أخرى.");
    } finally {
      setSaving(false);
    }
  };

  if (isLoading || !profile) {
    return (
      <main dir="rtl" className="flex min-h-[100dvh] items-center justify-center bg-background">
        <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
          <LoaderCircle className="size-4 animate-spin" /> جارٍ تجهيز موديلات الورشة…
        </p>
      </main>
    );
  }

  return (
    <main dir="rtl" className="min-h-[100dvh] bg-background px-4 pb-10 pt-7">
      <div className="mx-auto max-w-xl">
        <header>
          <p className="text-xs font-bold text-muted-foreground">الخطوة 3 من 3 · اختيارية</p>
          <h1 className="mt-2 text-2xl font-extrabold text-foreground">موديلات الورشة الأولية</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            إدخال هذه المعلومات يساعدك في حساب تكلفة الصالون وتحديد سعره وتتبع مخزونك بدقة.
          </p>
        </header>

        <Form {...form}>
          <form onSubmit={saveModel} className="mt-6 space-y-4" data-testid="form-onboarding-workshop-model">
            <label className="block space-y-1.5 text-sm font-bold">
              اسم الموديل
              <Input
                {...form.register("name", { required: "أدخل اسم الموديل." })}
                maxLength={80}
                data-testid="input-initial-model-name"
                className="h-12 rounded-xl"
                placeholder="مثال: صالون العائلة"
              />
              {form.formState.errors.name ? (
                <span role="alert" className="text-xs font-medium text-destructive">
                  {form.formState.errors.name.message}
                </span>
              ) : null}
            </label>
            <label className="block space-y-1.5 text-sm font-bold">
              النوع أو التركيبة
              <Input
                {...form.register("sofaType", { required: true })}
                maxLength={40}
                list="initial-model-shapes"
                data-testid="input-initial-model-shape"
                className="h-12 rounded-xl"
              />
              <datalist id="initial-model-shapes">
                <option value="L" />
                <option value="U" />
                <option value="7 مقاعد" />
                <option value="6 مقاعد" />
                <option value="طقم كامل" />
                <option value="قطعة مفردة" />
                <option value="طاولة و6 كراسي" />
              </datalist>
            </label>
            <div className="grid grid-cols-2 gap-3">
              {numericFields.map(({ key, label, min, max, step }) => (
                <label key={key} className="block space-y-1.5 text-xs font-bold text-muted-foreground">
                  {label}
                  <WesternNumericInput
                    {...form.register(key, {
                      valueAsNumber: true,
                      min: { value: min, message: `القيمة يجب ألا تقل عن ${min}.` },
                      required: "أدخل قيمة هذا الحقل.",
                    })}
                    type="number"
                    required
                    min={min}
                    max={max}
                    step={step ?? 1}
                    data-testid={`input-initial-model-${key}`}
                    className="h-11 rounded-xl text-sm text-foreground"
                  />
                </label>
              ))}
            </div>
            <p className="rounded-xl bg-secondary/70 px-3.5 py-3 text-xs leading-relaxed text-muted-foreground">
              إذا تخطيت هذه الصفحة، يمكنك إضافة النماذج لاحقاً من: إدارة الورشة ← موديلات الورشة والاستهلاك.
            </p>
            {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="submit"
                disabled={saving}
                data-testid="button-save-initial-model"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-foreground px-4 text-sm font-bold text-background disabled:opacity-60"
              >
                {saving ? <LoaderCircle className="size-4 animate-spin" /> : null}
                حفظ ومتابعة
              </button>
              <button
                type="button"
                onClick={() => void skip()}
                disabled={saving}
                data-testid="button-skip-initial-model"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 text-sm font-bold text-foreground disabled:opacity-60"
              >
                <ArrowRight className="size-4" /> تخطي
              </button>
            </div>
          </form>
        </Form>
      </div>
    </main>
  );
}
