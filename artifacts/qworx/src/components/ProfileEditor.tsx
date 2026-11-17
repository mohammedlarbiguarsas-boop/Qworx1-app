import { useState } from "react";
import { useForm } from "react-hook-form";
import { useRequestUploadUrl } from "@workspace/api-client-react";
import { Camera, Pencil } from "lucide-react";

import { Form } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useI18n } from "@/lib/i18n";
import { useQworxState } from "@/lib/qworx";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type ProfileDraft = { name: string; bio: string; city: string; phone: string };
type ImageKind = "avatar" | "cover";

const MAX_IMAGE_BYTES = 5_000_000;

export function profileImageUrl(path?: string | null) {
  if (!path) return "";
  return path.startsWith("/objects/") ? `/api/storage${path}` : path;
}

async function uploadImage(file: File, requestUpload: ReturnType<typeof useRequestUploadUrl>["mutateAsync"]) {
  const { uploadURL, objectPath } = await requestUpload({
    data: { name: file.name, size: file.size, contentType: file.type },
  });
  const response = await fetch(uploadURL, {
    method: "PUT",
    headers: { "Content-Type": file.type },
    body: file,
  });
  if (!response.ok) throw new Error("تعذر رفع الصورة.");
  return objectPath;
}

export function ProfileEditor({
  onSaved,
}: {
  onSaved?: (profile: ProfileDraft & { avatarUrl: string; coverUrl: string }) => void;
}) {
  const { t, dir } = useI18n();
  const { state, action } = useQworxState();
  const requestUpload = useRequestUploadUrl();
  const profile = state?.profile;
  const [open, setOpen] = useState(false);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState("");
  const [coverPreview, setCoverPreview] = useState("");
  const [error, setError] = useState("");
  const form = useForm<ProfileDraft>({
    values: {
      name: profile?.name ?? "",
      bio: profile?.bio ?? "",
      city: profile?.city ?? "",
      phone: profile?.phone ?? "",
    },
  });

  const chooseImage = (kind: ImageKind, file?: File) => {
    if (!file) return;
    if (!file.type.startsWith("image/") || file.size > MAX_IMAGE_BYTES) {
      setError("اختر صورة صالحة لا يتجاوز حجمها 5 ميغابايت.");
      return;
    }
    setError("");
    const preview = URL.createObjectURL(file);
    if (kind === "avatar") {
      setAvatarFile(file);
      setAvatarPreview(preview);
    } else {
      setCoverFile(file);
      setCoverPreview(preview);
    }
  };

  const save = form.handleSubmit(async (values) => {
    if (!profile) return;
    setError("");
    try {
      const [avatarUrl, coverUrl] = await Promise.all([
        avatarFile ? uploadImage(avatarFile, requestUpload.mutateAsync) : Promise.resolve(profile.avatarUrl),
        coverFile ? uploadImage(coverFile, requestUpload.mutateAsync) : Promise.resolve(profile.coverUrl),
      ]);
      const next = { ...values, avatarUrl, coverUrl };
      await action.mutateAsync({
        data: {
          action: "editProfile",
          data: { ...next },
        },
      });
      onSaved?.(next);
      setAvatarFile(null);
      setCoverFile(null);
      setAvatarPreview("");
      setCoverPreview("");
      setOpen(false);
    } catch {
      setError("تعذر حفظ التغييرات. حاول مجدداً.");
    }
  });

  return (
    <>
      <button
        type="button"
        disabled={!profile}
        onClick={() => { setError(""); setOpen(true); }}
        data-testid="button-edit-profile"
        className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-foreground px-4 py-3.5 text-[13px] font-extrabold text-background shadow-sm disabled:opacity-50"
      >
        <Pencil className="size-4" /> [ ✏️ تعديل البروفايل ]
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent dir={dir} className="max-h-[90dvh] overflow-y-auto rounded-3xl">
          <DialogHeader>
            <DialogTitle>تعديل البروفايل</DialogTitle>
            <DialogDescription>حدّث معلوماتك لتظهر فوراً في ملفك الشخصي والتغذية.</DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={save} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                {([
                  ["avatar", "الصورة الشخصية", profile?.avatarUrl],
                  ["cover", "صورة الغلاف", profile?.coverUrl],
                ] as const).map(([kind, label, current]) => {
                  const preview = kind === "avatar" ? avatarPreview : coverPreview;
                  const image = preview || profileImageUrl(current);
                  return (
                    <label key={kind} className="cursor-pointer">
                      <span className="mb-1.5 block text-[11px] font-bold text-muted-foreground">{label}</span>
                      <span className={`relative flex overflow-hidden rounded-xl border border-border bg-surface ${kind === "avatar" ? "aspect-square" : "aspect-video"}`}>
                        {image ? <img src={image} alt="" className="size-full object-cover" /> : <span className="m-auto text-muted-foreground"><Camera className="size-5" /></span>}
                        <input
                          type="file"
                          accept="image/*"
                          data-testid={`input-profile-${kind}`}
                          className="sr-only"
                          onChange={(event) => chooseImage(kind, event.currentTarget.files?.[0])}
                        />
                      </span>
                    </label>
                  );
                })}
              </div>
              <label className="grid gap-1.5 text-[11px] font-bold">
                الاسم الكامل أو اسم المحل
                <Input maxLength={100} data-testid="input-profile-name" {...form.register("name", { required: true })} />
              </label>
              <label className="grid gap-1.5 text-[11px] font-bold">
                نبذة أو التخصص
                <Textarea rows={3} maxLength={800} data-testid="input-profile-bio" {...form.register("bio")} />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="grid gap-1.5 text-[11px] font-bold">
                  الولاية / المدينة
                  <Input maxLength={120} data-testid="input-profile-city" {...form.register("city")} />
                </label>
                <label className="grid gap-1.5 text-[11px] font-bold">
                  رقم الهاتف
                  <Input type="tel" maxLength={40} data-testid="input-profile-phone" {...form.register("phone")} />
                </label>
              </div>
              {error ? <p role="alert" className="text-[11px] font-semibold text-destructive">{error}</p> : null}
              <button type="submit" disabled={action.isPending || requestUpload.isPending} data-testid="button-save-profile" className="w-full rounded-xl bg-foreground px-4 py-3 text-[12px] font-extrabold text-background disabled:opacity-50">
                {action.isPending || requestUpload.isPending ? "جارٍ الحفظ…" : "حفظ التغييرات"}
              </button>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </>
  );
}
