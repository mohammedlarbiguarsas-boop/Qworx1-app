import { useEffect, useMemo, useRef, useState, type FormEvent, type TouchEvent } from "react";
import { useUser } from "@clerk/react";
import {
  useCreateQworxConversation,
  useQworxAction,
  useSendQworxMessage,
} from "@workspace/api-client-react";
import { useNavigate } from "@tanstack/react-router";
import {
  AlertTriangle,
  Camera,
  ChevronLeft,
  ChevronRight,
  Download,
  Ellipsis,
  Eye,
  EyeOff,
  Flag,
  MessageCircle,
  Plus,
  Shield,
  Trash2,
  VolumeX,
  X,
} from "lucide-react";

import { QworxContentComposer } from "@/components/QworxContentComposer";
import { profileImageUrl } from "@/components/ProfileEditor";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useI18n } from "@/lib/i18n";
import { useQworxState, type QworxStory } from "@/lib/qworx";

type StoryGroup = {
  authorId: string;
  authorName: string;
  authorRole: string;
  authorAvatarUrl: string;
  stories: QworxStory[];
};

const PHOTO_DURATION = 7_000;
const VIDEO_DURATION = 15_000;
const SEEN_STORIES_KEY = "qworx-seen-stories";
const HIDDEN_STORIES_KEY = "qworx-hidden-stories";
const MUTED_STORY_AUTHORS_KEY = "qworx-muted-story-authors";

function readStoredIds(key: string) {
  if (typeof window === "undefined") return new Set<string>();
  try {
    const stored = window.localStorage.getItem(key);
    const parsed: unknown = stored ? JSON.parse(stored) : [];
    return new Set(
      Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === "string") : [],
    );
  } catch {
    return new Set<string>();
  }
}

function scopedStorageKey(key: string, userId?: string) {
  return `${key}:${userId ?? "anonymous"}`;
}

export function QworxStoriesRail() {
  const { dir } = useI18n();
  const { user } = useUser();
  const { state, action } = useQworxState();
  const navigate = useNavigate();
  const storageScope = user?.id ?? "anonymous";
  const [composerOpen, setComposerOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [progress, setProgress] = useState(0);
  const [seenStories, setSeenStories] = useState<Set<string>>(() =>
    readStoredIds(scopedStorageKey(SEEN_STORIES_KEY, user?.id)),
  );
  const [hiddenStoryIds, setHiddenStoryIds] = useState<Set<string>>(() =>
    readStoredIds(scopedStorageKey(HIDDEN_STORIES_KEY, user?.id)),
  );
  const [mutedAuthorIds, setMutedAuthorIds] = useState<Set<string>>(() =>
    readStoredIds(scopedStorageKey(MUTED_STORY_AUTHORS_KEY, user?.id)),
  );
  const [reply, setReply] = useState("");
  const [replyError, setReplyError] = useState("");
  const [replyPending, setReplyPending] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [reportDialogOpen, setReportDialogOpen] = useState(false);
  const [viewsDialogOpen, setViewsDialogOpen] = useState(false);
  const [mutedDialogOpen, setMutedDialogOpen] = useState(false);
  const [reportReason, setReportReason] = useState("inappropriate");
  const [storyActionPending, setStoryActionPending] = useState(false);
  const [storyNotice, setStoryNotice] = useState("");
  const [loadedStorageScope, setLoadedStorageScope] = useState(storageScope);
  const touchStartX = useRef<number | null>(null);
  const elapsedBeforePause = useRef(0);
  const timerStartedAt = useRef(0);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const createConversation = useCreateQworxConversation();
  const sendMessage = useSendQworxMessage();
  const recordStoryView = useQworxAction();
  const recordStoryViewMutation = recordStoryView.mutate;

  useEffect(() => {
    setSeenStories(readStoredIds(scopedStorageKey(SEEN_STORIES_KEY, user?.id)));
    setHiddenStoryIds(readStoredIds(scopedStorageKey(HIDDEN_STORIES_KEY, user?.id)));
    setMutedAuthorIds(readStoredIds(scopedStorageKey(MUTED_STORY_AUTHORS_KEY, user?.id)));
    setLoadedStorageScope(storageScope);
    setActiveIndex(null);
    setMenuOpen(false);
    setDeleteDialogOpen(false);
    setReportDialogOpen(false);
    setViewsDialogOpen(false);
    setMutedDialogOpen(false);
  }, [storageScope, user?.id]);

  const stories = useMemo(() => {
    const now = Date.now();
    return (state?.activeStories ?? []).filter((story) => {
      const expiry = Date.parse(story.expiresAt);
      return Number.isNaN(expiry) || expiry > now;
    });
  }, [state?.activeStories]);

  const allGroups = useMemo(() => {
    const byAuthor = new Map<string, StoryGroup>();
    stories.forEach((story) => {
      const existing = byAuthor.get(story.authorId);
      if (existing) {
        existing.stories.push(story);
      } else {
        byAuthor.set(story.authorId, {
          authorId: story.authorId,
          authorName: story.authorName,
          authorRole: story.authorRole,
          authorAvatarUrl: story.authorAvatarUrl,
          stories: [story],
        });
      }
    });
    return [...byAuthor.values()];
  }, [stories]);

  const groups = useMemo(
    () =>
      allGroups
        .map((group) => ({
          ...group,
          stories: group.stories.filter((story) => !hiddenStoryIds.has(story.id)),
        }))
        .filter((group) => group.stories.length > 0 && !mutedAuthorIds.has(group.authorId)),
    [allGroups, hiddenStoryIds, mutedAuthorIds],
  );
  const orderedStories = useMemo(() => groups.flatMap((group) => group.stories), [groups]);
  const activeStory = activeIndex === null ? null : (orderedStories[activeIndex] ?? null);
  const activeStoryId = activeStory?.id;
  const activeStoryAuthorId = activeStory?.authorId;
  const activeStoryDuration = activeStory?.mediaType === "video" ? VIDEO_DURATION : PHOTO_DURATION;
  const storyPaused =
    menuOpen || deleteDialogOpen || reportDialogOpen || viewsDialogOpen || mutedDialogOpen;
  const activeGroup = activeStory
    ? groups.find((group) => group.authorId === activeStory.authorId)
    : undefined;
  const activeGroupStoryIndex =
    activeGroup?.stories.findIndex((story) => story.id === activeStory?.id) ?? -1;
  const isOwnStory = activeStory?.authorId === state?.profile?.id;

  useEffect(() => {
    if (!activeStoryId || loadedStorageScope !== storageScope) return;
    setSeenStories((previous) => {
      const next = new Set(previous);
      next.add(activeStoryId);
      try {
        window.localStorage.setItem(
          scopedStorageKey(SEEN_STORIES_KEY, user?.id),
          JSON.stringify([...next]),
        );
      } catch {
        // Viewing stories remains available when browser storage is restricted.
      }
      return next;
    });
  }, [activeStoryId, loadedStorageScope, storageScope, user?.id]);

  useEffect(() => {
    if (loadedStorageScope !== storageScope) return;
    try {
      window.localStorage.setItem(
        scopedStorageKey(HIDDEN_STORIES_KEY, user?.id),
        JSON.stringify([...hiddenStoryIds]),
      );
    } catch {
      // Hiding stories remains available for this session when storage is restricted.
    }
  }, [hiddenStoryIds, loadedStorageScope, storageScope, user?.id]);

  useEffect(() => {
    if (loadedStorageScope !== storageScope) return;
    try {
      window.localStorage.setItem(
        scopedStorageKey(MUTED_STORY_AUTHORS_KEY, user?.id),
        JSON.stringify([...mutedAuthorIds]),
      );
    } catch {
      // Muting remains available for this session when storage is restricted.
    }
  }, [loadedStorageScope, mutedAuthorIds, storageScope, user?.id]);

  useEffect(() => {
    if (!activeStoryId || !activeStoryAuthorId || activeStoryAuthorId === state?.profile?.id)
      return;
    recordStoryViewMutation({
      data: { action: "recordStoryView", data: { storyId: activeStoryId } },
    });
  }, [activeStoryId, activeStoryAuthorId, recordStoryViewMutation, state?.profile?.id]);

  useEffect(() => {
    elapsedBeforePause.current = 0;
    timerStartedAt.current = Date.now();
    setProgress(0);
    if (!activeStoryId) {
      setReply("");
      setReplyError("");
    }
  }, [activeStoryId]);

  useEffect(() => {
    if (!activeStoryId) {
      setProgress(0);
      setReply("");
      setReplyError("");
      return;
    }
    if (storyPaused) {
      if (timerStartedAt.current) {
        elapsedBeforePause.current += Date.now() - timerStartedAt.current;
      }
      videoRef.current?.pause();
      return;
    }
    timerStartedAt.current = Date.now();
    if (activeStory.mediaType === "video") {
      void videoRef.current?.play().catch(() => undefined);
    }
    const timer = window.setInterval(() => {
      const elapsed = elapsedBeforePause.current + Date.now() - timerStartedAt.current;
      const value = Math.min(elapsed / activeStoryDuration, 1);
      setProgress(value);
      if (value >= 1) {
        window.clearInterval(timer);
        setActiveIndex((current) => {
          if (current === null || current >= orderedStories.length - 1) return null;
          return current + 1;
        });
      }
    }, 100);
    return () => window.clearInterval(timer);
  }, [
    activeStoryDuration,
    activeStoryId,
    activeStory?.mediaType,
    orderedStories.length,
    storyPaused,
  ]);

  const openGroup = (group: StoryGroup) => {
    const firstStoryIndex = orderedStories.findIndex((story) => story.id === group.stories[0]?.id);
    if (firstStoryIndex >= 0) setActiveIndex(firstStoryIndex);
  };

  const closeViewer = () => {
    setActiveIndex(null);
    setReply("");
    setReplyError("");
    setMenuOpen(false);
    setDeleteDialogOpen(false);
    setReportDialogOpen(false);
    setViewsDialogOpen(false);
  };

  const moveStory = (direction: -1 | 1) => {
    setActiveIndex((current) => {
      if (current === null) return null;
      const nextIndex = current + direction;
      if (nextIndex < 0) return null;
      if (nextIndex >= orderedStories.length) return null;
      return nextIndex;
    });
  };

  const sendReply = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const message = reply.trim();
    if (!message || !activeStory || activeStory.authorId === state?.profile?.id || replyPending)
      return;
    setReplyError("");
    setReplyPending(true);
    try {
      const { conversation } = await createConversation.mutateAsync({
        data: { profileId: activeStory.authorId },
      });
      await sendMessage.mutateAsync({ conversationId: conversation.id, data: { body: message } });
      setReply("");
      closeViewer();
      await navigate({ to: "/messages", search: { conversationId: conversation.id } });
    } catch {
      setReplyError("تعذر إرسال الرد. لم يتم إرسال رسالتك؛ حاول مجدداً.");
    } finally {
      setReplyPending(false);
    }
  };

  const changePrivacy = async (visibility: "public" | "private") => {
    if (!activeStory || storyActionPending) return;
    setStoryActionPending(true);
    setStoryNotice("");
    try {
      await action.mutateAsync({
        data: {
          action: "setStoryPrivacy",
          data: { storyId: activeStory.id, visibility },
        },
      });
      setStoryNotice(
        visibility === "private" ? "أصبحت القصة مرئية لك فقط." : "أصبحت القصة مرئية للجميع.",
      );
      setMenuOpen(false);
    } catch {
      setStoryNotice("تعذر تحديث خصوصية القصة. حاول مجدداً.");
    } finally {
      setStoryActionPending(false);
    }
  };

  const deleteActiveStory = async () => {
    if (!activeStory || storyActionPending) return;
    setStoryActionPending(true);
    try {
      await action.mutateAsync({
        data: { action: "deleteStory", data: { storyId: activeStory.id } },
      });
      setDeleteDialogOpen(false);
      closeViewer();
      setStoryNotice("حُذفت القصة.");
    } catch {
      setStoryNotice("تعذر حذف القصة. حاول مجدداً.");
    } finally {
      setStoryActionPending(false);
    }
  };

  const reportActiveStory = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!activeStory || storyActionPending) return;
    setStoryActionPending(true);
    setStoryNotice("");
    try {
      await recordStoryView.mutateAsync({
        data: {
          action: "reportStory",
          data: { storyId: activeStory.id, reason: reportReason },
        },
      });
      setReportDialogOpen(false);
      setStoryNotice("تم إرسال البلاغ للمراجعة.");
    } catch {
      setStoryNotice("تعذر إرسال البلاغ الآن. حاول مجدداً.");
    } finally {
      setStoryActionPending(false);
    }
  };

  const downloadActiveStory = () => {
    if (!activeStory) return;
    const link = document.createElement("a");
    link.href = profileImageUrl(activeStory.mediaUrl);
    link.download = `qworx-story-${activeStory.id}.${activeStory.mediaType === "video" ? "mp4" : "jpg"}`;
    link.rel = "noopener";
    link.click();
    setMenuOpen(false);
  };

  const hideActiveStory = () => {
    if (!activeStory) return;
    setHiddenStoryIds((previous) => new Set(previous).add(activeStory.id));
    closeViewer();
    setStoryNotice("تم إخفاء هذه القصة من جهازك.");
  };

  const muteActiveAuthor = () => {
    if (!activeStory) return;
    setMutedAuthorIds((previous) => new Set(previous).add(activeStory.authorId));
    closeViewer();
    setStoryNotice(
      `تم كتم قصص ${activeStory.authorName}. يمكنك إلغاء الكتم من قائمة القصص المكتومة.`,
    );
  };

  const unmuteAuthor = (authorId: string) => {
    setMutedAuthorIds((previous) => {
      const next = new Set(previous);
      next.delete(authorId);
      return next;
    });
  };

  const handleTouchStart = (event: TouchEvent<HTMLDivElement>) => {
    touchStartX.current = event.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (event: TouchEvent<HTMLDivElement>) => {
    if (touchStartX.current === null) return;
    const endX = event.changedTouches[0]?.clientX;
    const delta = endX === undefined ? 0 : endX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(delta) < 48) return;
    moveStory((dir === "rtl" ? delta > 0 : delta < 0) ? 1 : -1);
  };

  if (!stories.length && !state?.profile) return null;

  return (
    <>
      <section aria-label="القصص النشطة" dir={dir} className="mb-4">
        <div className="mb-2 flex items-center justify-between px-1">
          <h2 className="text-[13px] font-extrabold tracking-tight text-foreground">
            قصص من مجتمع Qworx
          </h2>
          <div className="flex items-center gap-2">
            {mutedAuthorIds.size > 0 ? (
              <button
                type="button"
                onClick={() => setMutedDialogOpen(true)}
                data-testid="button-manage-muted-stories"
                className="text-[10px] font-bold text-muted-foreground underline-offset-2 hover:underline"
              >
                قصص مكتومة ({mutedAuthorIds.size})
              </button>
            ) : null}
            {groups.length > 0 ? (
              <span
                className="rounded-full bg-amber-100/80 px-2 py-1 text-[9px] font-bold text-amber-950"
                data-testid="text-stories-count"
              >
                {groups.length} حساب
              </span>
            ) : null}
          </div>
        </div>
        {storyNotice ? (
          <div
            role="status"
            data-testid="status-story-action"
            className="mb-2 flex items-center justify-between gap-2 rounded-xl bg-[#f5efe3] px-3 py-2 text-[11px] font-semibold text-[#493a2b]"
          >
            <span>{storyNotice}</span>
            <button
              type="button"
              onClick={() => setStoryNotice("")}
              aria-label="إغلاق التنبيه"
              className="flex size-6 shrink-0 items-center justify-center rounded-full hover:bg-black/5"
            >
              <X className="size-3.5" />
            </button>
          </div>
        ) : null}
        <div className="flex snap-x snap-mandatory gap-2.5 overflow-x-auto overscroll-x-contain px-1 pb-2 pt-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <button
            type="button"
            onClick={() => setComposerOpen(true)}
            data-testid="button-add-story"
            aria-label="إضافة قصة جديدة"
            className="group relative flex w-[82px] shrink-0 snap-start flex-col items-center gap-1.5 text-center"
          >
            <span className="relative block aspect-[0.69] w-full overflow-hidden rounded-[20px] border border-amber-900/10 bg-[#efe5d0] shadow-[0_3px_12px_rgba(85,57,22,0.08)] transition duration-200 group-hover:-translate-y-1 group-active:scale-[0.97]">
              {state?.profile?.avatarUrl ? (
                <img
                  src={profileImageUrl(state.profile.avatarUrl)}
                  alt=""
                  className="absolute inset-0 size-full object-cover opacity-60"
                />
              ) : (
                <span className="absolute inset-0 bg-[radial-gradient(circle_at_70%_18%,#f7c76f_0,transparent_34%),linear-gradient(150deg,#d9e0cc,#f3e4cd)]" />
              )}
              <span className="absolute inset-0 bg-gradient-to-t from-[#30291f]/75 via-[#30291f]/10 to-transparent" />
              <span className="absolute left-1/2 top-1/2 flex size-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-[3px] border-[#f8f5ed] bg-[#c57037] text-white shadow-md transition duration-200 group-hover:rotate-90">
                <Plus className="size-4" strokeWidth={2.7} />
              </span>
              <span className="absolute bottom-2 left-1 right-1 text-[9px] font-extrabold leading-tight text-white">
                شارك لحظتك
              </span>
            </span>
            <span className="w-full truncate text-[10px] font-bold text-foreground">قصتي</span>
          </button>

          {groups.map((group) => {
            const unseen = group.stories.some((story) => !seenStories.has(story.id));
            const cover = group.stories[0];
            if (!cover) return null;
            return (
              <button
                key={group.authorId}
                type="button"
                onClick={() => openGroup(group)}
                data-testid={`card-story-author-${group.authorId}`}
                aria-label={`عرض قصص ${group.authorName}`}
                className="group relative flex w-[82px] shrink-0 snap-start flex-col items-center gap-1.5 text-center"
              >
                <span className="relative block aspect-[0.69] w-full overflow-hidden rounded-[20px] bg-[#d9d2c2] shadow-[0_3px_12px_rgba(66,48,26,0.12)] transition duration-200 group-hover:-translate-y-1 group-active:scale-[0.97]">
                  {cover.mediaType === "video" ? (
                    <video
                      src={profileImageUrl(cover.mediaUrl)}
                      muted
                      playsInline
                      preload="metadata"
                      aria-label={`معاينة قصة ${group.authorName}`}
                      className="absolute inset-0 size-full object-cover"
                    />
                  ) : (
                    <img
                      src={profileImageUrl(cover.mediaUrl)}
                      alt=""
                      loading="lazy"
                      className="absolute inset-0 size-full object-cover transition duration-300 group-hover:scale-105"
                    />
                  )}
                  <span className="absolute inset-0 bg-gradient-to-t from-[#221c18]/80 via-[#221c18]/5 to-transparent" />
                  <span className="absolute inset-x-0 top-0 h-12 bg-gradient-to-b from-black/35 to-transparent" />
                  <span
                    className="absolute left-2 top-2 size-9 rounded-full p-[2px]"
                    style={{
                      background: unseen
                        ? "conic-gradient(from 20deg, #d07338, #f2c766, #c15142, #d07338)"
                        : "linear-gradient(135deg, #a8a397, #c6c1b5)",
                    }}
                  >
                    <span className="block size-full rounded-full bg-[#f7f3eb] p-[2px]">
                      {group.authorAvatarUrl ? (
                        <img
                          src={profileImageUrl(group.authorAvatarUrl)}
                          alt=""
                          className="size-full rounded-full object-cover"
                        />
                      ) : (
                        <span className="flex size-full items-center justify-center rounded-full bg-[#e7d5b9] text-[11px] font-extrabold text-[#5d4937]">
                          {group.authorName.slice(0, 1)}
                        </span>
                      )}
                    </span>
                  </span>
                  <span className="absolute inset-x-1 bottom-2 text-[10px] font-extrabold leading-tight text-white [text-shadow:0_1px_4px_rgba(0,0,0,0.4)]">
                    <span
                      className="block truncate"
                      data-testid={`text-story-author-${group.authorId}`}
                    >
                      {group.authorName}
                    </span>
                  </span>
                  {group.stories.length > 1 ? (
                    <span
                      className="absolute right-2 top-2 rounded-full bg-[#29241f]/55 px-1.5 py-0.5 text-[8px] font-bold text-white"
                      data-testid={`text-story-count-${group.authorId}`}
                    >
                      {group.stories.length}
                    </span>
                  ) : null}
                </span>
                <span className="w-full truncate text-[10px] font-bold text-foreground">
                  {group.authorName}
                </span>
              </button>
            );
          })}
          {!groups.length && state?.profile ? (
            <button
              type="button"
              onClick={() => setComposerOpen(true)}
              data-testid="button-story-empty-prompt"
              className="flex h-[112px] min-w-[190px] items-center gap-3 rounded-[20px] border border-dashed border-[#d9c9aa] bg-[#f5efe3] px-3 text-start transition hover:bg-[#efe5d3]"
            >
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#c57037] text-white">
                <Camera className="size-4" />
              </span>
              <span>
                <strong className="block text-[11px]">ابدأ أول قصة</strong>
                <span className="mt-0.5 block text-[9px] leading-relaxed text-muted-foreground">
                  لحظة صغيرة من يومك تكفي.
                </span>
              </span>
            </button>
          ) : null}
        </div>
      </section>

      <QworxContentComposer mode="story" open={composerOpen} onOpenChange={setComposerOpen} />

      <Dialog open={!!activeStory} onOpenChange={(open) => !open && closeViewer()}>
        <DialogContent
          dir={dir}
          data-testid="dialog-story-viewer"
          className="fixed inset-0 z-[70] grid h-[100dvh] w-screen max-w-none translate-x-0 translate-y-0 grid-rows-[auto_1fr_auto] gap-0 overflow-hidden rounded-none border-0 bg-[#171a18] p-0 text-[#faf7ef] shadow-none duration-200 left-0 top-0 [&>button]:hidden"
        >
          <DialogTitle className="sr-only">
            {activeStory ? `قصة ${activeStory.authorName}` : "عارض القصص"}
          </DialogTitle>
          {activeStory && activeGroup ? (
            <>
              <header className="absolute inset-x-0 top-0 z-20 px-4 pt-[max(14px,env(safe-area-inset-top))]">
                <div className="mb-4 flex gap-1" dir="ltr" aria-label="تقدم القصص">
                  {activeGroup.stories.map((story, index) => (
                    <span
                      key={story.id}
                      data-testid={`progress-story-${story.id}`}
                      className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/25"
                    >
                      <span
                        className="block h-full rounded-full bg-[#f5c66d]"
                        style={{
                          width:
                            index < activeGroupStoryIndex
                              ? "100%"
                              : index === activeGroupStoryIndex
                                ? `${progress * 100}%`
                                : "0%",
                        }}
                      />
                    </span>
                  ))}
                </div>
                <div className="flex items-center gap-3">
                  {activeStory.authorAvatarUrl ? (
                    <img
                      src={profileImageUrl(activeStory.authorAvatarUrl)}
                      alt=""
                      className="size-9 rounded-full border border-white/35 object-cover"
                    />
                  ) : (
                    <span className="flex size-9 items-center justify-center rounded-full border border-white/35 bg-[#c57037] text-xs font-bold">
                      {activeStory.authorName.slice(0, 1)}
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <strong className="block truncate text-[13px] font-extrabold">
                      {activeStory.authorName}
                    </strong>
                    <span className="block truncate text-[10px] text-white/65">
                      {activeStory.authorRole}
                    </span>
                  </span>
                  <DropdownMenu dir={dir} open={menuOpen} onOpenChange={setMenuOpen}>
                    <DropdownMenuTrigger asChild>
                      <button
                        type="button"
                        data-testid="button-story-options"
                        aria-label="خيارات القصة"
                        className="flex size-10 items-center justify-center rounded-full bg-black/25 text-white transition hover:bg-white/15 active:scale-95"
                      >
                        <Ellipsis className="size-5" />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="z-[90] min-w-52">
                      {isOwnStory ? (
                        <>
                          <DropdownMenuSub>
                            <DropdownMenuSubTrigger data-testid="menu-story-privacy">
                              <Shield className="size-4" />
                              خصوصية القصة
                            </DropdownMenuSubTrigger>
                            <DropdownMenuSubContent className="z-[90]">
                              <DropdownMenuRadioGroup
                                value={activeStory.visibility ?? "public"}
                                onValueChange={(value) =>
                                  void changePrivacy(value === "private" ? "private" : "public")
                                }
                              >
                                <DropdownMenuRadioItem
                                  value="public"
                                  data-testid="option-story-public"
                                >
                                  يمكن للجميع رؤيتها
                                </DropdownMenuRadioItem>
                                <DropdownMenuRadioItem
                                  value="private"
                                  data-testid="option-story-private"
                                >
                                  أنا فقط
                                </DropdownMenuRadioItem>
                              </DropdownMenuRadioGroup>
                            </DropdownMenuSubContent>
                          </DropdownMenuSub>
                          <DropdownMenuItem
                            onSelect={() => setViewsDialogOpen(true)}
                            data-testid="menu-story-views"
                          >
                            <Eye className="size-4" />
                            عرض المشاهدات ({activeStory.viewCount ?? 0})
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onSelect={() => void downloadActiveStory()}
                            data-testid="menu-story-save"
                          >
                            <Download className="size-4" />
                            حفظ القصة على الجهاز
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onSelect={() => setDeleteDialogOpen(true)}
                            data-testid="menu-story-delete"
                            className="text-destructive focus:text-destructive"
                          >
                            <Trash2 className="size-4" />
                            حذف القصة
                          </DropdownMenuItem>
                        </>
                      ) : (
                        <>
                          <DropdownMenuItem
                            onSelect={() => setReportDialogOpen(true)}
                            data-testid="menu-story-report"
                          >
                            <Flag className="size-4" />
                            الإبلاغ عن القصة
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onSelect={muteActiveAuthor}
                            data-testid="menu-story-mute"
                          >
                            <VolumeX className="size-4" />
                            كتم قصص هذا المستخدم
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onSelect={hideActiveStory}
                            data-testid="menu-story-hide"
                          >
                            <EyeOff className="size-4" />
                            إخفاء هذه القصة
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onSelect={() => void downloadActiveStory()}
                            data-testid="menu-story-save"
                          >
                            <Download className="size-4" />
                            حفظ القصة على الجهاز
                          </DropdownMenuItem>
                        </>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                  <button
                    type="button"
                    onClick={closeViewer}
                    data-testid="button-close-story"
                    aria-label="إغلاق القصة"
                    className="flex size-10 items-center justify-center rounded-full bg-black/25 text-white transition hover:bg-white/15 active:scale-95"
                  >
                    <X className="size-5" />
                  </button>
                </div>
              </header>

              <div
                className="relative row-span-3 flex min-h-0 h-[100dvh] w-full items-center justify-center bg-[#171a18]"
                onTouchStart={handleTouchStart}
                onTouchEnd={handleTouchEnd}
                data-testid={`story-view-${activeStory.id}`}
              >
                {activeStory.mediaType === "video" ? (
                  <video
                    ref={videoRef}
                    key={activeStory.id}
                    src={profileImageUrl(activeStory.mediaUrl)}
                    autoPlay
                    muted
                    controls
                    playsInline
                    onEnded={() => moveStory(1)}
                    aria-label={`قصة فيديو من ${activeStory.authorName}`}
                    className="absolute inset-0 size-full object-contain"
                  />
                ) : (
                  <img
                    key={activeStory.id}
                    src={profileImageUrl(activeStory.mediaUrl)}
                    alt={activeStory.caption || `قصة ${activeStory.authorName}`}
                    className="absolute inset-0 size-full object-contain"
                  />
                )}
                <div className="pointer-events-none absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-black/55 to-transparent" />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-64 bg-gradient-to-t from-black/80 via-black/35 to-transparent" />
                <button
                  type="button"
                  onClick={() => moveStory(-1)}
                  data-testid="button-previous-story"
                  aria-label="القصة السابقة"
                  className="absolute inset-y-1/3 start-0 z-10 flex w-[18%] items-center justify-start ps-3 text-white/85 transition hover:text-white"
                >
                  <span className="flex size-9 items-center justify-center rounded-full bg-black/20 backdrop-blur-sm">
                    <ChevronLeft className="size-5" />
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => moveStory(1)}
                  data-testid="button-next-story"
                  aria-label="القصة التالية"
                  className="absolute inset-y-1/3 end-0 z-10 flex w-[18%] items-center justify-end pe-3 text-white/85 transition hover:text-white"
                >
                  <span className="flex size-9 items-center justify-center rounded-full bg-black/20 backdrop-blur-sm">
                    <ChevronRight className="size-5" />
                  </span>
                </button>
                <div className="pointer-events-none absolute inset-x-5 bottom-[calc(90px+env(safe-area-inset-bottom))] z-10">
                  {activeStory.caption ? (
                    <p
                      data-testid={`text-story-caption-${activeStory.id}`}
                      className="max-w-[34rem] whitespace-pre-wrap text-[15px] font-medium leading-relaxed text-white [text-shadow:0_1px_10px_rgba(0,0,0,0.6)]"
                    >
                      {activeStory.caption}
                    </p>
                  ) : null}
                </div>
              </div>

              <footer className="absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-[#171a18] via-[#171a18]/95 to-transparent px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-10">
                {storyNotice ? (
                  <p
                    role="status"
                    data-testid="status-story-viewer-action"
                    className="mb-3 rounded-xl bg-white/10 px-3 py-2 text-center text-[11px] font-semibold text-white"
                  >
                    {storyNotice}
                  </p>
                ) : null}
                {activeStory.authorId === state?.profile?.id ? (
                  <div
                    className="flex h-12 items-center justify-center gap-2 rounded-full border border-white/20 bg-white/5 text-[12px] font-semibold text-white/75"
                    data-testid="text-own-story-hint"
                  >
                    <Camera className="size-4" />
                    هذه قصتك، شاركها مع مجتمعك
                  </div>
                ) : (
                  <form
                    onSubmit={(event) => void sendReply(event)}
                    className="flex items-center gap-2"
                  >
                    <label className="sr-only" htmlFor="story-reply">
                      اكتب رداً على قصة {activeStory.authorName}
                    </label>
                    <input
                      id="story-reply"
                      value={reply}
                      onChange={(event) => setReply(event.target.value)}
                      maxLength={2000}
                      data-testid="input-story-reply"
                      placeholder="اكتب رداً…"
                      className="h-12 min-w-0 flex-1 rounded-full border border-white/25 bg-white/10 px-4 text-[13px] text-white outline-none placeholder:text-white/60 focus:border-[#f5c66d]"
                    />
                    <button
                      type="submit"
                      disabled={!reply.trim() || replyPending}
                      data-testid="button-send-story-reply"
                      aria-label="إرسال الرد"
                      className="flex h-12 items-center gap-2 rounded-full bg-[#f0bd62] px-4 text-[12px] font-extrabold text-[#30251a] transition hover:bg-[#ffcf78] active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <MessageCircle className="size-4" />
                      {replyPending ? "جارٍ الإرسال…" : "رد"}
                    </button>
                  </form>
                )}
                {replyError ? (
                  <p
                    role="alert"
                    data-testid="status-story-reply-error"
                    className="mt-2 text-center text-[11px] font-semibold text-[#ffb3a5]"
                  >
                    {replyError}
                  </p>
                ) : null}
              </footer>
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent dir={dir} className="max-w-sm rounded-2xl">
          <DialogTitle className="text-right">حذف القصة؟</DialogTitle>
          <p className="text-right text-sm leading-relaxed text-muted-foreground">
            سيُحذف المحتوى من حسابك والتخزين المشترك، ولا يمكن التراجع عن ذلك.
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setDeleteDialogOpen(false)}
              data-testid="button-cancel-story-delete"
              className="flex-1 rounded-xl border border-border px-3 py-2.5 text-sm font-semibold"
            >
              إلغاء
            </button>
            <button
              type="button"
              onClick={() => void deleteActiveStory()}
              disabled={storyActionPending}
              data-testid="button-confirm-story-delete"
              className="flex-1 rounded-xl bg-destructive px-3 py-2.5 text-sm font-bold text-destructive-foreground disabled:opacity-50"
            >
              {storyActionPending ? "جارٍ الحذف…" : "حذف القصة"}
            </button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={reportDialogOpen} onOpenChange={setReportDialogOpen}>
        <DialogContent dir={dir} className="max-w-sm rounded-2xl">
          <div className="flex items-center gap-2">
            <AlertTriangle className="size-5 text-amber-700" />
            <DialogTitle>الإبلاغ عن القصة</DialogTitle>
          </div>
          <p className="text-sm text-muted-foreground">
            سيُسجّل البلاغ لمراجعته، ولن تظهر هويتك لصاحب القصة.
          </p>
          <form onSubmit={(event) => void reportActiveStory(event)} className="space-y-3">
            <label htmlFor="story-report-reason" className="block text-sm font-semibold">
              سبب الإبلاغ
            </label>
            <select
              id="story-report-reason"
              value={reportReason}
              onChange={(event) => setReportReason(event.target.value)}
              data-testid="select-story-report-reason"
              className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm"
            >
              <option value="inappropriate">محتوى غير مناسب</option>
              <option value="spam">رسائل مزعجة أو احتيال</option>
              <option value="harassment">إساءة أو مضايقة</option>
              <option value="other">سبب آخر</option>
            </select>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setReportDialogOpen(false)}
                data-testid="button-cancel-story-report"
                className="flex-1 rounded-xl border border-border px-3 py-2.5 text-sm font-semibold"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={storyActionPending}
                data-testid="button-submit-story-report"
                className="flex-1 rounded-xl bg-foreground px-3 py-2.5 text-sm font-bold text-background disabled:opacity-50"
              >
                {storyActionPending ? "جارٍ الإرسال…" : "إرسال البلاغ"}
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={viewsDialogOpen} onOpenChange={setViewsDialogOpen}>
        <DialogContent dir={dir} className="max-w-xs rounded-2xl text-center">
          <DialogTitle>مشاهدات القصة</DialogTitle>
          <p className="text-4xl font-black text-[#c57037]" data-testid="text-story-view-count">
            {activeStory?.viewCount ?? 0}
          </p>
          <p className="text-sm text-muted-foreground">عدد الحسابات التي شاهدت هذه القصة.</p>
          <button
            type="button"
            onClick={() => setViewsDialogOpen(false)}
            data-testid="button-close-story-views"
            className="w-full rounded-xl bg-foreground px-3 py-2.5 text-sm font-bold text-background"
          >
            إغلاق
          </button>
        </DialogContent>
      </Dialog>

      <Dialog open={mutedDialogOpen} onOpenChange={setMutedDialogOpen}>
        <DialogContent dir={dir} className="max-w-sm rounded-2xl">
          <DialogTitle className="text-right">القصص المكتومة</DialogTitle>
          <div className="max-h-[55dvh] space-y-2 overflow-y-auto">
            {[...mutedAuthorIds].map((authorId) => {
              const authorName =
                allGroups.find((group) => group.authorId === authorId)?.authorName ??
                state?.profileDirectory?.find((profile) => profile.id === authorId)?.name ??
                "حساب مكتوم";
              return (
                <div
                  key={authorId}
                  className="flex items-center justify-between gap-3 rounded-xl bg-surface px-3 py-2"
                  data-testid={`row-muted-story-author-${authorId}`}
                >
                  <span className="min-w-0 truncate text-sm font-semibold">{authorName}</span>
                  <button
                    type="button"
                    onClick={() => unmuteAuthor(authorId)}
                    data-testid={`button-unmute-story-author-${authorId}`}
                    className="shrink-0 rounded-lg border border-border px-2.5 py-1.5 text-xs font-bold"
                  >
                    إلغاء الكتم
                  </button>
                </div>
              );
            })}
            {mutedAuthorIds.size === 0 ? (
              <p className="py-4 text-center text-sm text-muted-foreground">
                لا توجد حسابات مكتومة.
              </p>
            ) : null}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
