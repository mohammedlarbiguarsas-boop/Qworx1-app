import {
  ImagePlus,
  Pencil,
  Play,
  Plus,
  Trash2,
  Video,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";

import { Form } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  defaultArtisanProfile,
  portfolioItems,
  readArtisanProfile,
  specialtyOptions,
  type ArtisanSpecialty,
} from "@/lib/artisan";
import workSampleVideo from "@/assets/work-sample-loop.mp4";
import { useI18n, type TranslationKey } from "@/lib/i18n";

type WorkMediaType = "image" | "video";

type ArtisanWorkPost = {
  id: string;
  mediaType: WorkMediaType;
  mediaSrc: string;
  posterSrc?: string;
  title?: string;
  titleKey?: TranslationKey;
  description?: string;
  descriptionKey?: TranslationKey;
  specialty: ArtisanSpecialty;
};

type WorkDraft = {
  title: string;
  specialty: ArtisanSpecialty;
  description: string;
};

type WorkMediaDraft = {
  src: string;
  type: WorkMediaType;
  posterSrc?: string;
  fileName?: string;
};

const STORAGE_KEY = "qworx.artisan.work.v1";
const MAX_FILE_BYTES = 1_400_000;
const MAX_LOCAL_MEDIA_CHARS = 2_100_000;
const specialtyByWorkId: Record<string, ArtisanSpecialty> = {
  evada: "upholstery",
  "boucle-chair": "upholstery",
  legs: "woodworking",
};

function getSeedWorkPosts(): ArtisanWorkPost[] {
  return portfolioItems.map((item) => ({
    id: item.id,
    mediaType: item.media === "video" ? "video" : "image",
    mediaSrc: item.media === "video" ? workSampleVideo : item.image,
    posterSrc: item.image,
    titleKey: item.titleKey,
    descriptionKey: item.descriptionKey,
    specialty: specialtyByWorkId[item.id] ?? "upholstery",
  }));
}

function isWorkPost(value: unknown): value is ArtisanWorkPost {
  if (!value || typeof value !== "object") return false;
  const post = value as Partial<ArtisanWorkPost>;
  return (
    typeof post.id === "string" &&
    (post.mediaType === "image" || post.mediaType === "video") &&
    typeof post.mediaSrc === "string" &&
    typeof post.specialty === "string" &&
    specialtyOptions.some((option) => option.id === post.specialty) &&
    (post.title === undefined || typeof post.title === "string") &&
    (post.description === undefined || typeof post.description === "string") &&
    (post.titleKey === undefined || typeof post.titleKey === "string") &&
    (post.descriptionKey === undefined || typeof post.descriptionKey === "string") &&
    (post.posterSrc === undefined || typeof post.posterSrc === "string")
  );
}

function readStoredWorkPosts(): ArtisanWorkPost[] | null {
  if (typeof window === "undefined") return null;
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === null) return null;
    const parsed: unknown = JSON.parse(stored);
    return Array.isArray(parsed) && parsed.every(isWorkPost) ? parsed : null;
  } catch {
    return null;
  }
}

function approximateLocalMediaSize(posts: ArtisanWorkPost[]) {
  return posts.reduce((total, post) => {
    return total + (post.mediaSrc.startsWith("data:") ? post.mediaSrc.length : 0);
  }, 0);
}

function WorkMedia({
  post,
  title,
  playLabel,
  photoLabel,
  videoLabel,
}: {
  post: ArtisanWorkPost;
  title: string;
  playLabel: string;
  photoLabel: string;
  videoLabel: string;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);

  return (
    <div className="relative aspect-[4/3] overflow-hidden bg-muted">
      {post.mediaType === "video" ? (
        <>
          <video
            ref={videoRef}
            src={post.mediaSrc}
            poster={post.posterSrc}
            controls
            playsInline
            preload="metadata"
            aria-label={title}
            data-testid={`video-work-${post.id}`}
            className="size-full object-cover"
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onEnded={() => setPlaying(false)}
          />
          {!playing ? (
            <button
              type="button"
              onClick={() => {
                void videoRef.current?.play().catch(() => setPlaying(false));
              }}
              aria-label={`${playLabel}: ${title}`}
              data-testid={`button-play-work-${post.id}`}
              className="absolute inset-0 flex items-center justify-center bg-foreground/10"
            >
              <span className="flex size-14 items-center justify-center rounded-full bg-background/90 text-foreground shadow-lg">
                <Play className="ms-1 size-6 fill-current" />
              </span>
            </button>
          ) : null}
        </>
      ) : (
        <img
          src={post.mediaSrc}
          alt={title}
          data-testid={`img-work-${post.id}`}
          className="size-full object-cover"
        />
      )}
      <span className="absolute bottom-3 start-3 rounded-full bg-foreground/75 px-3 py-1.5 text-[10px] font-extrabold text-background backdrop-blur">
        {post.mediaType === "video" ? videoLabel : photoLabel}
      </span>
    </div>
  );
}

export function ArtisanWorkPortfolio() {
  const { t } = useI18n();
  const [posts, setPosts] = useState<ArtisanWorkPost[]>(getSeedWorkPosts);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [mediaDraft, setMediaDraft] = useState<WorkMediaDraft | null>(null);
  const [mediaError, setMediaError] = useState("");
  const [storageMessage, setStorageMessage] = useState("");
  const [notice, setNotice] = useState("");
  const profile = readArtisanProfile();
  const form = useForm<WorkDraft>({
    defaultValues: {
      title: "",
      specialty: profile?.specialties[0] ?? defaultArtisanProfile.specialties[0] ?? "upholstery",
      description: "",
    },
  });

  useEffect(() => {
    const stored = readStoredWorkPosts();
    if (stored) setPosts(stored);
  }, []);

  const titleFor = (post: ArtisanWorkPost) => post.title ?? (post.titleKey ? t(post.titleKey) : "");
  const descriptionFor = (post: ArtisanWorkPost) =>
    post.description ?? (post.descriptionKey ? t(post.descriptionKey) : "");

  const persistPosts = (nextPosts: ArtisanWorkPost[]) => {
    if (approximateLocalMediaSize(nextPosts) > MAX_LOCAL_MEDIA_CHARS) {
      setStorageMessage(t("artisan.work.storageLimit"));
      return false;
    }

    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextPosts));
      setPosts(nextPosts);
      setStorageMessage("");
      return true;
    } catch {
      setStorageMessage(t("artisan.work.storageError"));
      return false;
    }
  };

  const openNewWork = () => {
    setEditingId(null);
    setMediaDraft(null);
    setMediaError("");
    setNotice("");
    form.reset({
      title: "",
      specialty: profile?.specialties[0] ?? defaultArtisanProfile.specialties[0] ?? "upholstery",
      description: "",
    });
    setModalOpen(true);
  };

  const openEditWork = (post: ArtisanWorkPost) => {
    setEditingId(post.id);
    setMediaDraft({
      src: post.mediaSrc,
      type: post.mediaType,
      ...(post.posterSrc ? { posterSrc: post.posterSrc } : {}),
    });
    setMediaError("");
    setNotice("");
    form.reset({
      title: titleFor(post),
      specialty: post.specialty,
      description: descriptionFor(post),
    });
    setModalOpen(true);
  };

  const chooseMedia = (file?: File) => {
    setMediaError("");
    if (!file) return;
    if (!file.type.startsWith("image/") && !file.type.startsWith("video/")) {
      setMediaError(t("artisan.work.invalidMedia"));
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setMediaError(t("artisan.work.fileTooLarge"));
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") {
        setMediaError(t("artisan.work.readMediaError"));
        return;
      }
      setMediaDraft({
        src: reader.result,
        type: file.type.startsWith("video/") ? "video" : "image",
        fileName: file.name,
      });
    };
    reader.onerror = () => setMediaError(t("artisan.work.readMediaError"));
    reader.readAsDataURL(file);
  };

  const submitWork = (values: WorkDraft) => {
    if (!mediaDraft) {
      setMediaError(t("artisan.work.mediaRequired"));
      return;
    }

    const updatedPost: ArtisanWorkPost = {
      id: editingId ?? `work-${Date.now()}`,
      mediaType: mediaDraft.type,
      mediaSrc: mediaDraft.src,
      ...(mediaDraft.type === "image"
        ? { posterSrc: mediaDraft.src }
        : mediaDraft.posterSrc
          ? { posterSrc: mediaDraft.posterSrc }
          : {}),
      title: values.title.trim(),
      description: values.description.trim(),
      specialty: values.specialty,
    };
    const nextPosts = editingId
      ? posts.map((post) => (post.id === editingId ? updatedPost : post))
      : [updatedPost, ...posts];

    if (!persistPosts(nextPosts)) return;
    setModalOpen(false);
    setNotice(t(editingId ? "artisan.work.updated" : "artisan.work.published"));
  };

  const deleteWork = (post: ArtisanWorkPost) => {
    if (!window.confirm(t("artisan.work.deleteConfirm"))) return;
    const deleted = persistPosts(posts.filter((current) => current.id !== post.id));
    if (deleted) setNotice(t("artisan.work.deleted"));
  };

  return (
    <>
      <div className="space-y-5 px-5 pb-5" data-testid="section-artisan-work-portfolio">
        <section className="flex items-end justify-between gap-4">
          <div>
            <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">
              {t("artisan.profile.portfolioHint")}
            </p>
          </div>
          <button
            type="button"
            onClick={openNewWork}
            data-testid="button-add-work"
            className="inline-flex shrink-0 items-center gap-2 rounded-2xl bg-foreground px-4 py-3 text-[12px] font-extrabold text-background shadow-sm transition-transform active:scale-[0.98]"
          >
            <Plus className="size-4" />
            {t("artisan.work.add")}
          </button>
        </section>

        {notice ? (
          <p
            role="status"
            data-testid="status-work-notice"
            className="rounded-2xl bg-surface px-4 py-3 text-[12px] font-bold text-foreground"
          >
            {notice}
          </p>
        ) : null}
        {storageMessage ? (
          <p
            role="alert"
            data-testid="status-work-storage-error"
            className="rounded-2xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-[12px] font-semibold text-destructive"
          >
            {storageMessage}
          </p>
        ) : null}

        {posts.length ? (
          <div className="space-y-5">
            {posts.map((post) => {
              const title = titleFor(post);
              const specialty = specialtyOptions.find((option) => option.id === post.specialty);
              return (
                <article
                  key={post.id}
                  data-testid={`card-work-${post.id}`}
                  className="overflow-hidden rounded-3xl border border-border bg-card"
                  style={{ boxShadow: "var(--shadow-soft)" }}
                >
                  <WorkMedia
                    post={post}
                    title={title}
                    playLabel={t("artisan.work.playVideo")}
                    photoLabel={t("artisan.profile.photo")}
                    videoLabel={t("artisan.profile.video")}
                  />
                  <div className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h2 className="text-[16px] font-extrabold tracking-tight text-foreground" data-testid={`text-work-title-${post.id}`}>
                          {title}
                        </h2>
                        <span className="mt-2 inline-flex rounded-full bg-surface px-3 py-1.5 text-[10px] font-bold text-secondary-foreground">
                          {specialty ? t(specialty.labelKey) : ""}
                        </span>
                      </div>
                      <div className="flex shrink-0 gap-2">
                        <button
                          type="button"
                          onClick={() => openEditWork(post)}
                          aria-label={`${t("artisan.work.edit")}: ${title}`}
                          data-testid={`button-edit-work-${post.id}`}
                          className="flex size-10 items-center justify-center rounded-xl border border-border text-foreground transition-colors hover:bg-surface"
                        >
                          <Pencil className="size-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteWork(post)}
                          aria-label={`${t("artisan.work.delete")}: ${title}`}
                          data-testid={`button-delete-work-${post.id}`}
                          className="flex size-10 items-center justify-center rounded-xl border border-border text-muted-foreground transition-colors hover:border-destructive/40 hover:text-destructive"
                        >
                          <Trash2 className="size-4" />
                        </button>
                      </div>
                    </div>
                    <p className="text-[13px] leading-relaxed text-secondary-foreground" data-testid={`text-work-description-${post.id}`}>
                      {descriptionFor(post)}
                    </p>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div
            data-testid="empty-work-portfolio"
            className="rounded-3xl border border-dashed border-border bg-card px-6 py-12 text-center"
          >
            <ImagePlus className="mx-auto size-8 text-muted-foreground" />
            <h2 className="mt-4 text-[15px] font-extrabold text-foreground">{t("artisan.work.emptyTitle")}</h2>
            <p className="mt-2 text-[12px] leading-relaxed text-muted-foreground">{t("artisan.work.emptyText")}</p>
          </div>
        )}
      </div>

      {modalOpen ? (
        <div
          className="fixed inset-0 z-40 flex items-end justify-center bg-foreground/35 p-3 backdrop-blur-[2px] sm:items-center"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setModalOpen(false);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="work-dialog-title"
            data-testid="dialog-work-editor"
            className="max-h-[calc(100dvh-1.5rem)] w-full max-w-md overflow-y-auto rounded-[28px] border border-border bg-card p-5 shadow-2xl"
          >
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <h2 id="work-dialog-title" className="text-[19px] font-extrabold text-foreground">
                  {t(editingId ? "artisan.work.editTitle" : "artisan.work.addTitle")}
                </h2>
                <p className="mt-1 text-[12px] leading-relaxed text-muted-foreground">
                  {t("artisan.work.mediaHint")}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label={t("artisan.work.close")}
                data-testid="button-close-work-dialog"
                className="flex size-9 shrink-0 items-center justify-center rounded-full border border-border text-foreground"
              >
                <X className="size-4" />
              </button>
            </div>

            <Form {...form}>
              <form onSubmit={form.handleSubmit(submitWork)} className="space-y-4" noValidate>
                <div className="space-y-2">
                  <label htmlFor="work-media" className="text-[12px] font-bold text-foreground">
                    {t("artisan.work.media")}
                  </label>
                  <label
                    htmlFor="work-media"
                    data-testid="label-work-media-upload"
                    className="flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl border border-dashed border-border bg-surface px-4 py-3 transition-colors hover:bg-muted"
                  >
                    {mediaDraft?.type === "video" ? (
                      <Video className="size-5 shrink-0 text-foreground" />
                    ) : (
                      <ImagePlus className="size-5 shrink-0 text-foreground" />
                    )}
                    <span className="min-w-0 flex-1 truncate text-[12px] font-semibold text-secondary-foreground">
                      {mediaDraft?.fileName ?? (mediaDraft ? t("artisan.work.changeMedia") : t("artisan.work.chooseMedia"))}
                    </span>
                    <input
                      id="work-media"
                      type="file"
                      accept="image/*,video/*"
                      onChange={(event) => chooseMedia(event.currentTarget.files?.[0])}
                      data-testid="input-work-media"
                      className="sr-only"
                    />
                  </label>
                  {mediaDraft ? (
                    <div className="overflow-hidden rounded-2xl bg-muted">
                      {mediaDraft.type === "video" ? (
                        <video
                          src={mediaDraft.src}
                          poster={mediaDraft.posterSrc}
                          controls
                          playsInline
                          preload="metadata"
                          data-testid="preview-work-media-video"
                          className="max-h-48 w-full object-cover"
                        />
                      ) : (
                        <img
                          src={mediaDraft.src}
                          alt={t("artisan.work.mediaPreview")}
                          data-testid="preview-work-media-image"
                          className="max-h-48 w-full object-cover"
                        />
                      )}
                    </div>
                  ) : null}
                  {mediaError ? <p role="alert" className="text-[11px] font-semibold text-destructive">{mediaError}</p> : null}
                  {storageMessage ? (
                    <p role="alert" data-testid="text-work-storage-form-error" className="text-[11px] font-semibold text-destructive">
                      {storageMessage}
                    </p>
                  ) : null}
                </div>

                <div className="space-y-2">
                  <label htmlFor="work-title" className="text-[12px] font-bold text-foreground">
                    {t("artisan.work.title")}
                  </label>
                  <Input
                    id="work-title"
                    placeholder={t("artisan.work.titlePlaceholder")}
                    maxLength={80}
                    data-testid="input-work-title"
                    className="h-12 rounded-2xl text-sm"
                    {...form.register("title", { required: t("artisan.work.titleRequired") })}
                  />
                  {form.formState.errors.title?.message ? (
                    <p role="alert" className="text-[11px] font-semibold text-destructive">{form.formState.errors.title.message}</p>
                  ) : null}
                </div>

                <div className="space-y-2">
                  <label htmlFor="work-specialty" className="text-[12px] font-bold text-foreground">
                    {t("artisan.work.specialty")}
                  </label>
                  <select
                    id="work-specialty"
                    data-testid="select-work-specialty"
                    className="h-12 w-full rounded-2xl border border-input bg-transparent px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                    {...form.register("specialty", { required: true })}
                  >
                    {specialtyOptions.map((option) => (
                      <option key={option.id} value={option.id}>{t(option.labelKey)}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-2">
                  <label htmlFor="work-description" className="text-[12px] font-bold text-foreground">
                    {t("artisan.work.description")}
                  </label>
                  <Textarea
                    id="work-description"
                    placeholder={t("artisan.work.descriptionPlaceholder")}
                    maxLength={280}
                    rows={4}
                    data-testid="textarea-work-description"
                    className="min-h-24 resize-y rounded-2xl text-sm"
                    {...form.register("description", { required: t("artisan.work.descriptionRequired") })}
                  />
                  {form.formState.errors.description?.message ? (
                    <p role="alert" className="text-[11px] font-semibold text-destructive">{form.formState.errors.description.message}</p>
                  ) : null}
                </div>

                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    data-testid="button-cancel-work"
                    className="flex-1 rounded-2xl border border-border px-4 py-3 text-[12px] font-bold text-foreground"
                  >
                    {t("artisan.work.cancel")}
                  </button>
                  <button
                    type="submit"
                    data-testid="button-publish-work"
                    className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-foreground px-4 py-3 text-[12px] font-extrabold text-background"
                  >
                    <Plus className="size-4" />
                    {t(editingId ? "artisan.work.save" : "artisan.work.publish")}
                  </button>
                </div>
              </form>
            </Form>
          </section>
        </div>
      ) : null}
    </>
  );
}
