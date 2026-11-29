import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { useRequestUploadUrl } from "@workspace/api-client-react";
import { Camera, Pencil, Trash2 } from "lucide-react";

import { Form } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { PhoneInput, WesternNumericInput } from "@/components/WesternNumericInput";
import { useI18n } from "@/lib/i18n";
import { useQworxState, type QworxProfileDetails } from "@/lib/qworx";
import { ALGERIAN_WILAYAS, TRANSPORT_DIRECTIONS } from "@/lib/transport";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

type SocialLinkKey = "facebook" | "instagram" | "tiktok" | "youtube" | "website";
type ProfileDraft = {
  name: string;
  bio: string;
  city: string;
  phone: string;
  storeName: string;
  supplierCategory: "fabric" | "foam" | "wood" | "accessories" | "general";
  supplierPaymentTerms: Array<"cash" | "credit" | "deposit">;
  supplierDeliveryAvailable: boolean;
  supplierDeliveryDetails: string;
  specialties: string;
  availability: "available" | "busy" | "unavailable";
  vehicleType: string;
  loadCapacity: string;
  regularRoutes: string;
  coverageWilayas: string[];
  transportDirections: Array<"east" | "west" | "north" | "south">;
  transportServices: Array<"daily" | "weekly">;
  transportDays: string[];
  experienceYears: string;
  showroomCategories: string;
  facebook: string;
  instagram: string;
  tiktok: string;
  youtube: string;
  website: string;
};
type SavedProfile = Omit<
  ProfileDraft,
  | SocialLinkKey
  | "specialties"
  | "availability"
  | "vehicleType"
  | "loadCapacity"
  | "regularRoutes"
  | "coverageWilayas"
  | "transportDirections"
  | "experienceYears"
  | "showroomCategories"
> & {
  avatarUrl: string;
  coverUrl: string;
  socialLinks: Record<SocialLinkKey, string>;
  specialties: string[];
  profileDetails: QworxProfileDetails;
};
type ImageKind = "avatar" | "cover";

const socialFields: Array<{ key: SocialLinkKey; label: string; placeholder: string }> = [
  { key: "facebook", label: "Facebook", placeholder: "https://facebook.com/..." },
  { key: "instagram", label: "Instagram", placeholder: "https://instagram.com/..." },
  { key: "tiktok", label: "TikTok", placeholder: "https://tiktok.com/@..." },
  { key: "youtube", label: "YouTube", placeholder: "https://youtube.com/..." },
  { key: "website", label: "الموقع الإلكتروني", placeholder: "https://example.com" },
];

function parseProfileList(value: string) {
  return [
    ...new Set(
      value
        .split(/[,،\n]/)
        .map((item) => item.trim())
        .filter(Boolean),
    ),
  ];
}

export function profileImageUrl(path?: string | null) {
  if (!path) return "";
  return path.startsWith("/objects/") ? `/api/storage${path}` : path;
}

async function uploadImage(
  file: File,
  requestUpload: ReturnType<typeof useRequestUploadUrl>["mutateAsync"],
) {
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
  triggerStyle = "button",
  triggerClassName,
}: {
  onSaved?: (profile: SavedProfile) => void;
  triggerStyle?: "button" | "icon";
  triggerClassName?: string;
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
  const [avatarRemoved, setAvatarRemoved] = useState(false);
  const [coverRemoved, setCoverRemoved] = useState(false);
  const [error, setError] = useState("");
  const profileDraft = (): ProfileDraft => ({
    name: profile?.name ?? "",
    bio: profile?.bio ?? "",
    city: profile?.city ?? "",
    phone: profile?.phone ?? "",
    storeName: profile?.storeName ?? "",
    supplierCategory: profile?.supplierCategory ?? "general",
    supplierPaymentTerms: profile?.supplierPaymentTerms ?? [],
    supplierDeliveryAvailable: profile?.supplierDeliveryAvailable ?? false,
    supplierDeliveryDetails: profile?.supplierDeliveryDetails ?? "",
    specialties: profile?.specialties?.join("، ") ?? "",
    availability: profile?.profileDetails?.availability ?? "available",
    vehicleType: profile?.profileDetails?.vehicleType ?? "",
    loadCapacity: profile?.profileDetails?.loadCapacity ?? "",
    regularRoutes: profile?.profileDetails?.regularRoutes?.join("، ") ?? "",
    coverageWilayas: profile?.profileDetails?.coverageWilayas ?? [],
    transportDirections: profile?.profileDetails?.transportDirections ?? [],
    transportServices: profile?.profileDetails?.transportServices ?? [],
    transportDays: profile?.profileDetails?.transportDays ?? [],
    experienceYears: profile?.profileDetails?.experienceYears ?? "",
    showroomCategories: profile?.profileDetails?.showroomCategories?.join("، ") ?? "",
    facebook: profile?.socialLinks?.["facebook"] ?? "",
    instagram: profile?.socialLinks?.["instagram"] ?? "",
    tiktok: profile?.socialLinks?.["tiktok"] ?? "",
    youtube: profile?.socialLinks?.["youtube"] ?? "",
    website: profile?.socialLinks?.["website"] ?? "",
  });
  const form = useForm<ProfileDraft>({
    defaultValues: profileDraft(),
  });

  const discardChanges = () => {
    if (avatarPreview) URL.revokeObjectURL(avatarPreview);
    if (coverPreview) URL.revokeObjectURL(coverPreview);
    setAvatarFile(null);
    setCoverFile(null);
    setAvatarPreview("");
    setCoverPreview("");
    setAvatarRemoved(false);
    setCoverRemoved(false);
    setError("");
    form.reset(profileDraft());
    setOpen(false);
  };

  const openEditor = () => {
    setError("");
    setAvatarRemoved(false);
    setCoverRemoved(false);
    form.reset(profileDraft());
    setOpen(true);
  };

  const chooseImage = (kind: ImageKind, file?: File) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("اختر ملف صورة صالحاً.");
      return;
    }
    setError("");
    const preview = URL.createObjectURL(file);
    if (kind === "avatar") {
      if (avatarPreview) URL.revokeObjectURL(avatarPreview);
      setAvatarFile(file);
      setAvatarPreview(preview);
      setAvatarRemoved(false);
    } else {
      if (coverPreview) URL.revokeObjectURL(coverPreview);
      setCoverFile(file);
      setCoverPreview(preview);
      setCoverRemoved(false);
    }
  };

  const clearImage = (kind: ImageKind) => {
    if (kind === "avatar") {
      if (avatarPreview) URL.revokeObjectURL(avatarPreview);
      setAvatarFile(null);
      setAvatarPreview("");
      setAvatarRemoved(true);
    } else {
      if (coverPreview) URL.revokeObjectURL(coverPreview);
      setCoverFile(null);
      setCoverPreview("");
      setCoverRemoved(true);
    }
  };

  const save = form.handleSubmit(async (values) => {
    if (!profile) return;
    setError("");
    try {
      const [avatarUrl, coverUrl] = await Promise.all([
        avatarFile
          ? uploadImage(avatarFile, requestUpload.mutateAsync)
          : Promise.resolve(avatarRemoved ? "" : profile.avatarUrl),
        coverFile
          ? uploadImage(coverFile, requestUpload.mutateAsync)
          : Promise.resolve(coverRemoved ? "" : profile.coverUrl),
      ]);
      const socialLinks = Object.fromEntries(
        socialFields.map(({ key }) => [key, values[key].trim()]),
      ) as Record<SocialLinkKey, string>;
      const specialties = parseProfileList(values.specialties);
      const profileDetails = {
        ...(profile.profileDetails ?? {}),
        availability: values.availability,
        ...(profile.role === "transporter"
          ? {
              vehicleType: values.vehicleType.trim(),
              loadCapacity: values.loadCapacity.trim(),
              regularRoutes: parseProfileList(values.regularRoutes),
              coverageWilayas: values.coverageWilayas,
              transportDirections: values.transportDirections,
              transportServices: values.transportServices,
              transportDays: values.transportDays,
            }
          : {}),
        ...(profile.role === "worker" ? { experienceYears: values.experienceYears.trim() } : {}),
        ...(profile.role === "showroom"
          ? { showroomCategories: parseProfileList(values.showroomCategories) }
          : {}),
      };
      const next = { ...values, specialties, profileDetails, avatarUrl, coverUrl, socialLinks };
      await action.mutateAsync({
        data: {
          action: "editProfile",
          data: {
            name: next.name,
            bio: next.bio,
            city: next.city,
            phone: next.phone,
            specialties: next.specialties,
            profileDetails: next.profileDetails,
            ...(profile.role === "supplier"
              ? {
                  storeName: next.storeName,
                  supplierCategory: next.supplierCategory,
                  supplierPaymentTerms: next.supplierPaymentTerms,
                  supplierDeliveryAvailable: next.supplierDeliveryAvailable,
                  supplierDeliveryDetails: next.supplierDeliveryDetails,
                }
              : {}),
            avatarUrl: next.avatarUrl,
            coverUrl: next.coverUrl,
            socialLinks: next.socialLinks,
          },
        },
      });
      onSaved?.(next);
      setAvatarFile(null);
      setCoverFile(null);
      if (avatarPreview) URL.revokeObjectURL(avatarPreview);
      if (coverPreview) URL.revokeObjectURL(coverPreview);
      setAvatarPreview("");
      setCoverPreview("");
      setAvatarRemoved(false);
      setCoverRemoved(false);
      setOpen(false);
    } catch {
      setError("تعذر حفظ التغييرات. حاول مجدداً.");
    }
  });

  return (
    <>
      {triggerStyle === "icon" ? (
        <button
          type="button"
          disabled={!profile}
          aria-label="تعديل معلومات الحساب"
          title="تعديل معلومات الحساب"
          onClick={openEditor}
          data-testid="button-edit-profile"
          className="flex size-10 items-center justify-center rounded-full border border-white/70 bg-white/90 text-foreground shadow-sm backdrop-blur transition hover:bg-white disabled:opacity-50"
        >
          <Pencil className="size-[18px]" />
        </button>
      ) : (
        <button
          type="button"
          disabled={!profile}
          onClick={openEditor}
          data-testid="button-edit-profile"
          className={cn(
            "mt-4 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-foreground px-4 py-3.5 text-[13px] font-extrabold text-background shadow-sm disabled:opacity-50",
            triggerClassName,
          )}
        >
          <Pencil className="size-4" /> تعديل الملف الشخصي
        </button>
      )}
      <Dialog
        open={open}
        onOpenChange={(nextOpen) => (nextOpen ? setOpen(true) : discardChanges())}
      >
        <DialogContent dir={dir} className="max-h-[90dvh] overflow-y-auto rounded-3xl">
          <DialogHeader>
            <DialogTitle>تعديل البروفايل</DialogTitle>
            <DialogDescription>
              حدّث معلوماتك لتظهر فوراً في ملفك الشخصي والتغذية.
            </DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={save} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                {(
                  [
                    ["avatar", "الصورة الشخصية", profile?.avatarUrl],
                    ["cover", "صورة الغلاف", profile?.coverUrl],
                  ] as const
                ).map(([kind, label, current]) => {
                  const preview = kind === "avatar" ? avatarPreview : coverPreview;
                  const removed = kind === "avatar" ? avatarRemoved : coverRemoved;
                  const image = preview || (removed ? "" : profileImageUrl(current));
                  return (
                    <div key={kind}>
                      <span className="mb-1.5 block text-[11px] font-bold text-muted-foreground">
                        {label}
                      </span>
                      <label
                        className={`relative flex cursor-pointer overflow-hidden rounded-xl border border-border bg-surface ${kind === "avatar" ? "aspect-square" : "aspect-video"}`}
                      >
                        {image ? (
                          <img src={image} alt="" className="size-full object-cover" />
                        ) : (
                          <span className="m-auto text-muted-foreground">
                            <Camera className="size-5" />
                          </span>
                        )}
                        <input
                          type="file"
                          accept="image/*"
                          data-testid={`input-profile-${kind}`}
                          className="sr-only"
                          onChange={(event) => {
                            const file = event.currentTarget.files?.[0];
                            event.currentTarget.value = "";
                            chooseImage(kind, file);
                          }}
                        />
                      </label>
                      <div className="mt-1.5 flex items-center justify-between gap-2">
                        <span className="text-[10px] text-muted-foreground">
                          اضغط على الصورة للاختيار
                        </span>
                        {image ? (
                          <button
                            type="button"
                            onClick={() => clearImage(kind)}
                            data-testid={`button-clear-profile-${kind}`}
                            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold text-destructive hover:bg-destructive/10"
                          >
                            <Trash2 className="size-3" /> مسح
                          </button>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
              <label className="grid gap-1.5 text-[11px] font-bold">
                الاسم الكامل أو اسم المحل
                <Input
                  maxLength={100}
                  data-testid="input-profile-name"
                  {...form.register("name", { required: true })}
                />
              </label>
              <label className="grid gap-1.5 text-[11px] font-bold">
                نبذة أو التخصص
                <Textarea
                  rows={3}
                  maxLength={800}
                  data-testid="input-profile-bio"
                  {...form.register("bio")}
                />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="grid gap-1.5 text-[11px] font-bold">
                  الولاية / المدينة
                  <Input
                    maxLength={120}
                    data-testid="input-profile-city"
                    {...form.register("city")}
                  />
                </label>
                <label className="grid gap-1.5 text-[11px] font-bold">
                  رقم الهاتف
                  <PhoneInput
                    type="tel"
                    maxLength={40}
                    data-testid="input-profile-phone"
                    {...form.register("phone")}
                  />
                </label>
              </div>
              <section
                className="space-y-3 rounded-2xl border border-border bg-surface p-3"
                data-testid="section-professional-profile-details"
              >
                <h3 className="text-[12px] font-extrabold">التخصص والتوفر المهني</h3>
                <label className="grid gap-1.5 text-[11px] font-bold">
                  التخصصات
                  <Input
                    maxLength={500}
                    placeholder="مثال: التنجيد، النجارة"
                    data-testid="input-profile-specialties"
                    {...form.register("specialties")}
                  />
                  <span className="text-[10px] font-medium text-muted-foreground">
                    افصل بين التخصصات بفاصلة.
                  </span>
                </label>
                <label className="grid gap-1.5 text-[11px] font-bold">
                  حالة التوفر
                  <select
                    data-testid="select-profile-availability"
                    className="h-11 rounded-xl border border-border bg-background px-3 text-[12px]"
                    {...form.register("availability")}
                  >
                    <option value="available">
                      {profile?.role === "transporter" ? "متاح للنقل الآن" : "متاح للعمل"}
                    </option>
                    <option value="busy">
                      {profile?.role === "transporter" ? "ممتلئ أو في رحلة حالياً" : "مشغول حالياً"}
                    </option>
                    <option value="unavailable">غير متاح</option>
                  </select>
                </label>
                {profile?.role === "transporter" ? (
                  <div
                    className="grid gap-3 sm:grid-cols-2"
                    data-testid="section-transporter-profile-fields"
                  >
                    <label className="grid gap-1.5 text-[11px] font-bold">
                      نوع المركبة
                      <Input
                        list="transporter-vehicle-presets"
                        maxLength={100}
                        data-testid="input-profile-vehicle-type"
                        {...form.register("vehicleType")}
                      />
                      <datalist id="transporter-vehicle-presets">
                        {[
                          "هاربين/DFSK",
                          "J5",
                          "Master",
                          "Sprinter",
                          "شاحنة متوسطة مقفلة",
                          "شاحنة كبيرة",
                          "أخرى",
                        ].map((vehicle) => (
                          <option key={vehicle} value={vehicle} />
                        ))}
                      </datalist>
                    </label>
                    <label className="grid gap-1.5 text-[11px] font-bold">
                      الحمولة
                      <Input
                        maxLength={100}
                        data-testid="input-profile-load-capacity"
                        {...form.register("loadCapacity")}
                      />
                    </label>
                    <label className="grid gap-1.5 text-[11px] font-bold sm:col-span-2">
                      المسارات المعتادة
                      <Textarea
                        rows={2}
                        maxLength={500}
                        data-testid="textarea-profile-regular-routes"
                        {...form.register("regularRoutes")}
                      />
                    </label>
                    <fieldset className="space-y-2 sm:col-span-2">
                      <legend className="mb-2 text-[11px] font-bold">
                        الولايات المغطاة ({form.watch("coverageWilayas").length} من 69)
                      </legend>
                      <div
                        className="grid max-h-44 grid-cols-2 gap-x-3 gap-y-2 overflow-y-auto rounded-xl border border-border bg-background p-3 sm:grid-cols-3"
                        data-testid="list-transporter-covered-wilayas"
                      >
                        {ALGERIAN_WILAYAS.map((wilaya) => (
                          <label
                            key={wilaya}
                            className="flex items-center gap-2 text-[10px] font-medium"
                          >
                            <input
                              type="checkbox"
                              value={wilaya}
                              className="size-4 accent-foreground"
                              data-testid={`checkbox-transporter-wilaya-${wilaya}`}
                              {...form.register("coverageWilayas")}
                            />
                            {wilaya}
                          </label>
                        ))}
                      </div>
                    </fieldset>
                    <fieldset className="space-y-2 sm:col-span-2">
                      <legend className="mb-2 text-[11px] font-bold">الاتجاهات المعتادة</legend>
                      <div className="flex flex-wrap gap-3">
                        {TRANSPORT_DIRECTIONS.map((direction) => (
                          <label
                            key={direction.value}
                            className="flex items-center gap-2 text-[11px] font-medium"
                          >
                            <input
                              type="checkbox"
                              value={direction.value}
                              className="size-4 accent-foreground"
                              data-testid={`checkbox-transporter-direction-${direction.value}`}
                              {...form.register("transportDirections")}
                            />
                            {direction.label}
                          </label>
                        ))}
                      </div>
                    </fieldset>
                    <fieldset className="space-y-2 sm:col-span-2">
                      <legend className="mb-2 text-[11px] font-bold">الخدمات المتاحة</legend>
                      <div className="flex flex-wrap gap-3">
                        {(["daily", "weekly"] as const).map((service) => (
                          <label
                            key={service}
                            className="flex items-center gap-2 text-[11px] font-medium"
                          >
                            <input
                              type="checkbox"
                              value={service}
                              className="size-4 accent-foreground"
                              data-testid={`checkbox-transporter-service-${service}`}
                              {...form.register("transportServices")}
                            />
                            {service === "daily" ? "بضائع يومية" : "أرائك أسبوعية"}
                          </label>
                        ))}
                      </div>
                    </fieldset>
                    <fieldset className="space-y-2 sm:col-span-2">
                      <legend className="mb-2 text-[11px] font-bold">أيام العمل المعتادة</legend>
                      <div className="flex flex-wrap gap-x-3 gap-y-2">
                        {[
                          "السبت",
                          "الأحد",
                          "الإثنين",
                          "الثلاثاء",
                          "الأربعاء",
                          "الخميس",
                          "الجمعة",
                        ].map((day) => (
                          <label
                            key={day}
                            className="flex items-center gap-2 text-[11px] font-medium"
                          >
                            <input
                              type="checkbox"
                              value={day}
                              className="size-4 accent-foreground"
                              data-testid={`checkbox-transporter-day-${day}`}
                              {...form.register("transportDays")}
                            />
                            {day}
                          </label>
                        ))}
                      </div>
                    </fieldset>
                  </div>
                ) : null}
                {profile?.role === "worker" ? (
                  <label
                    className="grid gap-1.5 text-[11px] font-bold"
                    data-testid="section-worker-profile-fields"
                  >
                    سنوات الخبرة
                    <WesternNumericInput
                      min="0"
                      step="1"
                      inputMode="numeric"
                      maxLength={20}
                      data-testid="input-profile-experience-years"
                      {...form.register("experienceYears")}
                    />
                  </label>
                ) : null}
                {profile?.role === "showroom" ? (
                  <label
                    className="grid gap-1.5 text-[11px] font-bold"
                    data-testid="section-showroom-profile-fields"
                  >
                    فئات المعرض
                    <Textarea
                      rows={2}
                      maxLength={500}
                      placeholder="مثال: غرف نوم، أرائك"
                      data-testid="textarea-profile-showroom-categories"
                      {...form.register("showroomCategories")}
                    />
                  </label>
                ) : null}
              </section>
              {profile?.role === "supplier" ? (
                <section
                  className="space-y-3 rounded-2xl border border-border bg-surface p-3"
                  data-testid="section-supplier-profile-fields"
                >
                  <h3 className="text-[12px] font-extrabold">معلومات المتجر والتوريد</h3>
                  <label className="grid gap-1.5 text-[11px] font-bold">
                    اسم المتجر الظاهر
                    <Input
                      maxLength={100}
                      data-testid="input-supplier-store-name"
                      {...form.register("storeName")}
                    />
                  </label>
                  <label className="grid gap-1.5 text-[11px] font-bold">
                    التخصص / الفئة
                    <select
                      className="h-11 rounded-xl border border-border bg-background px-3 text-[12px]"
                      data-testid="select-supplier-category"
                      {...form.register("supplierCategory")}
                    >
                      <option value="fabric">الأقمشة والجلود</option>
                      <option value="foam">الإسفنج</option>
                      <option value="wood">الخشب</option>
                      <option value="accessories">الإكسسوارات</option>
                      <option value="general">مواد متنوعة</option>
                    </select>
                  </label>
                  <fieldset className="space-y-2">
                    <legend className="text-[11px] font-bold">شروط الدفع</legend>
                    {(["cash", "credit", "deposit"] as const).map((term) => (
                      <label key={term} className="flex items-center gap-2 text-[11px] font-medium">
                        <input
                          type="checkbox"
                          value={term}
                          data-testid={`checkbox-supplier-payment-${term}`}
                          className="size-4 accent-foreground"
                          {...form.register("supplierPaymentTerms")}
                        />
                        {term === "cash" ? "نقداً" : term === "credit" ? "بالآجل" : "عربون"}
                      </label>
                    ))}
                  </fieldset>
                  <label className="flex items-center gap-2 text-[11px] font-bold">
                    <input
                      type="checkbox"
                      data-testid="checkbox-supplier-delivery-available"
                      className="size-4 accent-foreground"
                      {...form.register("supplierDeliveryAvailable")}
                    />
                    التوصيل متاح
                  </label>
                  <label className="grid gap-1.5 text-[11px] font-bold">
                    تفاصيل التوصيل والمناطق المغطاة
                    <Textarea
                      rows={2}
                      maxLength={240}
                      data-testid="textarea-supplier-delivery-details"
                      {...form.register("supplierDeliveryDetails")}
                    />
                  </label>
                </section>
              ) : null}
              <div className="space-y-2 border-t border-border pt-3">
                <h3 className="text-[12px] font-extrabold">روابط التواصل</h3>
                <div className="grid gap-2 sm:grid-cols-2">
                  {socialFields.map(({ key, label, placeholder }) => (
                    <label key={key} className="grid gap-1 text-[11px] font-bold">
                      {label}
                      <Input
                        type="url"
                        dir="ltr"
                        maxLength={500}
                        placeholder={placeholder}
                        data-testid={`input-profile-${key}`}
                        {...form.register(key)}
                      />
                    </label>
                  ))}
                </div>
                <p className="text-[10px] text-muted-foreground">
                  أدخل الروابط كاملة وتأكد من بدايتها بـ https://
                </p>
              </div>
              {error ? (
                <p role="alert" className="text-[11px] font-semibold text-destructive">
                  {error}
                </p>
              ) : null}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={discardChanges}
                  className="w-full rounded-xl border border-border px-4 py-3 text-[12px] font-bold"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={action.isPending || requestUpload.isPending}
                  data-testid="button-save-profile"
                  className="w-full rounded-xl bg-foreground px-4 py-3 text-[12px] font-extrabold text-background disabled:opacity-50"
                >
                  {action.isPending || requestUpload.isPending ? "جارٍ الحفظ…" : "حفظ التغييرات"}
                </button>
              </div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function ProfileImageQuickEdit({ kind }: { kind: ImageKind }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const { state, action } = useQworxState();
  const requestUpload = useRequestUploadUrl();
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const profile = state?.profile;
  const label = kind === "avatar" ? "الصورة الشخصية" : "صورة الغلاف";

  const updateImage = async (file: File) => {
    if (!profile) return;
    setError("");
    if (!file.type.startsWith("image/")) {
      setError("اختر ملف صورة صالحاً.");
      return;
    }

    setUploading(true);
    try {
      const objectPath = await uploadImage(file, requestUpload.mutateAsync);
      await action.mutateAsync({
        data: {
          action: "editProfile",
          data: {
            name: profile.name,
            bio: profile.bio,
            city: profile.city,
            phone: profile.phone,
            ...(profile.role === "supplier"
              ? {
                  storeName: profile.storeName,
                  supplierCategory: profile.supplierCategory,
                  supplierPaymentTerms: profile.supplierPaymentTerms,
                  supplierDeliveryAvailable: profile.supplierDeliveryAvailable,
                  supplierDeliveryDetails: profile.supplierDeliveryDetails,
                }
              : {}),
            avatarUrl: kind === "avatar" ? objectPath : profile.avatarUrl,
            coverUrl: kind === "cover" ? objectPath : profile.coverUrl,
            socialLinks: profile.socialLinks ?? {},
          },
        },
      });
    } catch {
      setError("تعذر تحديث الصورة. حاول مجدداً.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="relative">
      <button
        type="button"
        disabled={!profile || uploading}
        aria-label={`تحديث ${label}`}
        title={`تحديث ${label}`}
        data-testid={`button-update-profile-${kind}`}
        onClick={() => inputRef.current?.click()}
        className="flex size-9 items-center justify-center rounded-full border border-white/80 bg-white/90 text-foreground shadow-sm backdrop-blur transition hover:bg-white disabled:opacity-60"
      >
        <Camera className="size-4" />
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        data-testid={`input-quick-profile-${kind}`}
        className="sr-only"
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = "";
          if (file) void updateImage(file);
        }}
      />
      {error ? (
        <span
          role="alert"
          className="absolute end-0 top-full z-10 mt-1 w-max max-w-48 rounded-lg bg-destructive px-2 py-1 text-[10px] font-semibold text-destructive-foreground shadow-sm"
        >
          {error}
        </span>
      ) : null}
    </div>
  );
}
