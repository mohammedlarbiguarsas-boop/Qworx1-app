import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useAuth } from "@clerk/react";
import { ArrowRight, LoaderCircle } from "lucide-react";
import { useForm } from "react-hook-form";
import { useRequestUploadUrl } from "@workspace/api-client-react";

import { Form } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { OnboardingImageCropper } from "@/components/OnboardingImageCropper";
import { useQworxState } from "@/lib/qworx";
import { useProfession, type Profession } from "@/lib/profession";

type ProfileSetupValues = { name: string; bio: string };

export const Route = createFileRoute("/setup-profile")({
  head: () => ({
    meta: [
      { title: "إعداد الملف الشخصي — Qworx" },
      { name: "description", content: "أكمل إعداد ملفك التجاري في Qworx أو تخطّ هذه الخطوة." },
    ],
  }),
  component: ProfileSetupPage,
});

function roleHome(role: string, profileId: string) {
  if (role === "customer") return { to: "/workshop-gallery" as const };
  if (role === "transporter") return { to: "/transporter/trips" as const };
  if (role === "supplier") return { to: "/suppliers/$supplierId" as const, params: { supplierId: profileId } };
  if (role === "worker") return { to: "/" as const };
  return { to: "/" as const };
}

function continueFromProfile(role: string, profileId: string) {
  if (typeof window !== "undefined") {
    try {
      const pendingInvite = window.sessionStorage.getItem("qworx.pending-workshop-invite");
      if (role === "worker" && pendingInvite) {
        return { to: "/artisan/join" as const, search: { token: pendingInvite } };
      }
      if (role !== "worker") window.sessionStorage.removeItem("qworx.pending-workshop-invite");
    } catch {
      // The invitation is optional; continue to the selected account home if storage is unavailable.
    }
  }
  return roleHome(role, profileId);
}

function ProfileSetupPage() {
  const navigate = useNavigate();
  const { isLoaded, isSignedIn } = useAuth();
  const { ready: professionReady, setProfession } = useProfession();
  const { state, action, isLoading } = useQworxState();
  const upload = useRequestUploadUrl();
  const profile = state?.profile;
  const [avatar, setAvatar] = useState<File>();
  const [cover, setCover] = useState<File>();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const form = useForm<ProfileSetupValues>({ defaultValues: { name: "", bio: "" } });

  useEffect(() => {
    if (profile) form.reset({ name: profile.name, bio: profile.bio });
  }, [form, profile?.id, profile?.name, profile?.bio]);

  useEffect(() => {
    if (isLoaded && !isSignedIn) void navigate({ to: "/onboarding", replace: true });
    if (!isLoading && isSignedIn && !profile?.role) void navigate({ to: "/onboarding", replace: true });
    if (profile && profile.profileDetails?.onboardingStage !== "profile") {
      if (profile.profileDetails?.onboardingStage === "models" && profile.role === "workshopOwner") {
        void navigate({ to: "/setup-models", replace: true });
      } else if (profile.profileDetails?.onboardingStage === "complete" || !profile.profileDetails?.onboardingStage) {
        void navigate({ ...roleHome(profile.role, profile.id), replace: true } as never);
      }
    }
  }, [isLoaded, isLoading, isSignedIn, navigate, profile]);

  const uploadImage = async (file: File) => {
    const target = await upload.mutateAsync({
      data: { name: file.name, size: file.size, contentType: file.type },
    });
    const response = await fetch(target.uploadURL, {
      method: "PUT",
      headers: { "Content-Type": file.type },
      body: file,
    });
    if (!response.ok) throw new Error("تعذر رفع الصورة.");
    return target.objectPath;
  };

  const save = form.handleSubmit(async (values) => {
    if (!profile) return;
    setError("");
    setSaving(true);
    try {
      const [avatarUrl, coverUrl] = await Promise.all([
        avatar ? uploadImage(avatar) : Promise.resolve(profile.avatarUrl),
        cover ? uploadImage(cover) : Promise.resolve(profile.coverUrl),
      ]);
      const name = values.name.trim();
      if (!name) {
        setError("أدخل اسم الورشة أو النشاط التجاري.");
        setSaving(false);
        return;
      }
      await action.mutateAsync({
        data: {
          action: "editProfile",
          data: {
            name,
            bio: values.bio.trim(),
            city: profile.city,
            phone: profile.phone,
            avatarUrl,
            coverUrl,
            specialties: profile.specialties,
            profileDetails: {
              ...(profile.profileDetails ?? {}),
              onboardingStage: profile.role === "workshopOwner" ? "models" : "complete",
            },
          },
        },
      });
      const role = profile.role as Profession;
      setProfession(role);
      if (role === "workshopOwner") await navigate({ to: "/setup-models" });
      else await navigate(continueFromProfile(role, profile.id) as never);
    } catch {
      setError("تعذر حفظ الملف الشخصي. تحقق من الاتصال وحاول مجدداً.");
    } finally {
      setSaving(false);
    }
  });

  const skip = async () => {
    if (!profile) return;
    setError("");
    setSaving(true);
    try {
      const stage = profile.role === "workshopOwner" ? "models" : "complete";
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
            profileDetails: { ...(profile.profileDetails ?? {}), onboardingStage: stage },
          },
        },
      });
      if (profile.role === "workshopOwner") await navigate({ to: "/setup-models" });
      else await navigate(continueFromProfile(profile.role, profile.id) as never);
    } catch {
      setError("تعذر إكمال هذه الخطوة. حاول مرة أخرى.");
    } finally {
      setSaving(false);
    }
  };

  if (!professionReady || isLoading || !profile) {
    return (
      <main dir="rtl" className="flex min-h-[100dvh] items-center justify-center bg-background">
        <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
          <LoaderCircle className="size-4 animate-spin" /> جارٍ تجهيز ملفك…
        </p>
      </main>
    );
  }

  return (
    <main dir="rtl" className="min-h-[100dvh] bg-background px-4 pb-10 pt-7">
      <div className="mx-auto max-w-xl">
        <Link
          to="/onboarding"
          data-testid="link-back-role-selection"
          className="inline-flex items-center gap-2 text-sm font-bold text-muted-foreground"
        >
          <ArrowRight className="size-4" /> خطوة اختيار الدور
        </Link>
        <header className="mt-6">
          <p className="text-xs font-bold text-muted-foreground">الخطوة 2 من 3</p>
          <h1 className="mt-2 text-2xl font-extrabold text-foreground">إعداد الملف التجاري</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            أضف معلومات أساسية تساعد الآخرين على التعرف إلى نشاطك.
          </p>
        </header>

        <Form {...form}>
          <form onSubmit={save} className="mt-6 space-y-4" data-testid="form-onboarding-profile">
            <div className="grid gap-3">
              <OnboardingImageCropper
                kind="avatar"
                title="الصورة الشخصية"
                currentFile={avatar}
                onChange={setAvatar}
              />
              <OnboardingImageCropper
                kind="cover"
                title="صورة الغلاف"
                currentFile={cover}
                onChange={setCover}
              />
            </div>

            <label className="block space-y-1.5 text-sm font-bold">
              اسم الورشة / النشاط التجاري
              <Input
                {...form.register("name", { required: "أدخل اسم الورشة أو النشاط التجاري." })}
                maxLength={100}
                data-testid="input-onboarding-business-name"
                className="h-12 rounded-xl"
                placeholder="اكتب الاسم الذي سيظهر في ملفك"
              />
              {form.formState.errors.name ? (
                <span role="alert" className="text-xs font-medium text-destructive">
                  {form.formState.errors.name.message}
                </span>
              ) : null}
            </label>

            <label className="block space-y-1.5 text-sm font-bold">
              وصف مختصر
              <Textarea
                {...form.register("bio")}
                maxLength={800}
                data-testid="input-onboarding-business-bio"
                className="min-h-28 rounded-xl"
                placeholder="عرّف باختصار عن نشاطك وخدماتك"
              />
            </label>
            <p className="rounded-xl bg-secondary/70 px-3.5 py-3 text-xs leading-relaxed text-muted-foreground">
              يمكنك تعديل هذه المعلومات لاحقاً في أي وقت من خلال الملف الشخصي.
            </p>

            {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="submit"
                disabled={saving}
                data-testid="button-save-profile-and-continue"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-foreground px-4 text-sm font-bold text-background disabled:opacity-60"
              >
                {saving ? <LoaderCircle className="size-4 animate-spin" /> : null}
                حفظ ومتابعة
              </button>
              <button
                type="button"
                onClick={() => void skip()}
                disabled={saving}
                data-testid="button-skip-profile-setup"
                className="min-h-12 rounded-xl border border-border bg-card px-4 text-sm font-bold text-foreground disabled:opacity-60"
              >
                تخطي
              </button>
            </div>
          </form>
        </Form>
      </div>
    </main>
  );
}
