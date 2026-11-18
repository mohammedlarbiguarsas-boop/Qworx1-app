import { useState } from "react";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { profileImageUrl } from "@/components/ProfileEditor";
import { useI18n } from "@/lib/i18n";
import { useQworxState, type QworxStory } from "@/lib/qworx";

export function QworxStoriesRail() {
  const { t } = useI18n();
  const { state } = useQworxState();
  const [activeStory, setActiveStory] = useState<QworxStory | null>(null);
  const stories = state?.activeStories ?? [];
  if (!stories.length) return null;

  return (
    <>
      <section aria-label="القصص النشطة" className="mb-4 overflow-x-auto">
        <div className="flex w-max gap-3 px-1 py-2">
          {stories.map((story) => (
            <button
              key={story.id}
              type="button"
              onClick={() => setActiveStory(story)}
              className="flex w-[68px] flex-col items-center gap-1.5"
              aria-label={`عرض قصة ${story.authorName}`}
            >
              <img
                src={profileImageUrl(story.authorAvatarUrl) || "/favicon.ico"}
                alt=""
                className="size-14 rounded-full border-2 border-amber-600 object-cover p-0.5"
              />
              <span className="w-full truncate text-center text-[10px] font-semibold">{story.authorName}</span>
            </button>
          ))}
        </div>
      </section>
      <Dialog open={!!activeStory} onOpenChange={(open) => !open && setActiveStory(null)}>
        <DialogContent className="max-h-[88dvh] max-w-md overflow-hidden rounded-3xl p-3">
          {activeStory ? (
            <>
              <DialogHeader className="px-2 pt-1 text-right">
                <DialogTitle className="text-sm">{activeStory.authorName}</DialogTitle>
              </DialogHeader>
              {activeStory.mediaType === "video" ? (
                <video
                  src={profileImageUrl(activeStory.mediaUrl)}
                  controls
                  autoPlay
                  playsInline
                  className="max-h-[70dvh] w-full rounded-2xl bg-black object-contain"
                />
              ) : (
                <img
                  src={profileImageUrl(activeStory.mediaUrl)}
                  alt={activeStory.caption || t("feed.title")}
                  className="max-h-[70dvh] w-full rounded-2xl object-contain"
                />
              )}
              {activeStory.caption ? <p className="px-2 pb-2 text-sm">{activeStory.caption}</p> : null}
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
