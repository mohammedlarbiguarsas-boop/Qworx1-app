import { useEffect, useMemo, useRef, useState, type FormEvent, type TouchEvent } from "react";
import { useCreateQworxConversation, useSendQworxMessage } from "@workspace/api-client-react";
import { useNavigate } from "@tanstack/react-router";
import { Camera, ChevronLeft, ChevronRight, MessageCircle, Plus, X } from "lucide-react";

import { QworxContentComposer } from "@/components/QworxContentComposer";
import { profileImageUrl } from "@/components/ProfileEditor";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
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

function readSeenStories() {
  if (typeof window === "undefined") return new Set<string>();
  try {
    const stored = window.localStorage.getItem(SEEN_STORIES_KEY);
    const parsed: unknown = stored ? JSON.parse(stored) : [];
    return new Set(
      Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === "string") : [],
    );
  } catch {
    return new Set<string>();
  }
}

export function QworxStoriesRail() {
  const { dir } = useI18n();
  const { state } = useQworxState();
  const navigate = useNavigate();
  const [composerOpen, setComposerOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [progress, setProgress] = useState(0);
  const [seenStories, setSeenStories] = useState<Set<string>>(readSeenStories);
  const [reply, setReply] = useState("");
  const [replyError, setReplyError] = useState("");
  const [replyPending, setReplyPending] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const createConversation = useCreateQworxConversation();
  const sendMessage = useSendQworxMessage();

  const stories = useMemo(() => {
    const now = Date.now();
    return (state?.activeStories ?? []).filter((story) => {
      const expiry = Date.parse(story.expiresAt);
      return Number.isNaN(expiry) || expiry > now;
    });
  }, [state?.activeStories]);

  const groups = useMemo(() => {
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

  const orderedStories = useMemo(() => groups.flatMap((group) => group.stories), [groups]);
  const activeStory = activeIndex === null ? null : (orderedStories[activeIndex] ?? null);
  const activeStoryId = activeStory?.id;
  const activeStoryDuration = activeStory?.mediaType === "video" ? VIDEO_DURATION : PHOTO_DURATION;
  const activeGroup = activeStory
    ? groups.find((group) => group.authorId === activeStory.authorId)
    : undefined;
  const activeGroupStoryIndex =
    activeGroup?.stories.findIndex((story) => story.id === activeStory?.id) ?? -1;

  useEffect(() => {
    if (!activeStoryId) return;
    setSeenStories((previous) => {
      const next = new Set(previous);
      next.add(activeStoryId);
      try {
        window.localStorage.setItem(SEEN_STORIES_KEY, JSON.stringify([...next]));
      } catch {
        // Viewing stories remains available when browser storage is restricted.
      }
      return next;
    });
  }, [activeStoryId]);

  useEffect(() => {
    if (!activeStoryId) {
      setProgress(0);
      setReply("");
      setReplyError("");
      return;
    }
    const startedAt = Date.now();
    setProgress(0);
    const timer = window.setInterval(() => {
      const value = Math.min((Date.now() - startedAt) / activeStoryDuration, 1);
      setProgress(value);
      if (value >= 1) {
        setActiveIndex((current) => {
          if (current === null || current >= orderedStories.length - 1) return null;
          return current + 1;
        });
      }
    }, 100);
    return () => window.clearInterval(timer);
  }, [activeStoryDuration, activeStoryId, orderedStories.length]);

  const openGroup = (group: StoryGroup) => {
    const firstStoryIndex = orderedStories.findIndex((story) => story.id === group.stories[0]?.id);
    if (firstStoryIndex >= 0) setActiveIndex(firstStoryIndex);
  };

  const closeViewer = () => {
    setActiveIndex(null);
    setReply("");
    setReplyError("");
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
          {groups.length > 0 ? (
            <span
              className="rounded-full bg-amber-100/80 px-2 py-1 text-[9px] font-bold text-amber-950"
              data-testid="text-stories-count"
            >
              {groups.length} حساب
            </span>
          ) : null}
        </div>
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
    </>
  );
}
