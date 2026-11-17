import { createFileRoute, Link, useParams } from "@tanstack/react-router";
import { ArrowRight, Edit3, Heart, Phone, Star, Trash2 } from "lucide-react";
import { useState } from "react";

import { artisanAvatar, portfolioItems } from "@/lib/artisan";
import { profileImageUrl } from "@/components/ProfileEditor";
import { useI18n } from "@/lib/i18n";
import { useQworxState } from "@/lib/qworx";
import { PostDeleteOptions } from "@/components/PostDeleteOptions";
import workSampleVideo from "@/assets/work-sample-loop.mp4";

export const Route = createFileRoute("/artisan/workers/$workerId")({ component: WorkerPublicProfile });

function WorkerPublicProfile() {
  const { workerId } = useParams({ from: "/artisan/workers/$workerId" });
  const { dir } = useI18n();
  const { state, isLoading } = useQworxState(workerId);
  const { state: ownState, action } = useQworxState();
  const [rating, setRating] = useState("5");
  const [comment, setComment] = useState("");
  const [reviewStatus, setReviewStatus] = useState("");
  const [editingPostId, setEditingPostId] = useState("");
  const [editingCaption, setEditingCaption] = useState("");
  const profile = state?.profile;
  const average = state?.reviews?.length
    ? state.reviews.reduce((sum, review) => sum + review.rating, 0) / state.reviews.length
    : 0;
  const wall = state?.posts?.length ? state.posts : portfolioItems.map((item) => ({
    id: item.id,
    caption: item.descriptionKey,
    mediaUrl: item.media === "video" ? workSampleVideo : item.image,
    mediaType: item.media,
    createdAt: "",
  }));
  const submitReview = async () => {
    if (!ownState?.workshop?.id) return;
    try {
      await action.mutateAsync({
        data: {
          action: "reviewWorker",
          data: { workshopId: ownState.workshop.id, workerId, rating: Number(rating), comment },
        },
      });
      setComment("");
      setReviewStatus("تم حفظ التقييم.");
    } catch {
      setReviewStatus("لا يمكن إضافة تقييم إلا لعامل مرتبط بورشتك.");
    }
  };
  const toggleLike = (postId: string) =>
    action.mutateAsync({ data: { action: "togglePostLike", data: { postId } } }).catch(() => setReviewStatus("تعذر تحديث الإعجاب."));
  const savePost = async (postId: string) => {
    try {
      await action.mutateAsync({ data: { action: "updatePost", data: { postId, caption: editingCaption.trim() } } });
      setEditingPostId("");
    } catch {
      setReviewStatus("تعذر تعديل المنشور.");
    }
  };
  const deletePost = async (postId: string, mode: "image" | "text" | "all") => {
    if (mode === "all" && !window.confirm("هل تريد حذف هذا المنشور نهائياً؟")) return;
    try {
      await action.mutateAsync({ data: { action: "deletePost", data: { postId, mode } } });
    } catch {
      setReviewStatus("تعذر حذف المنشور.");
    }
  };

  if (isLoading) return <main className="mx-auto min-h-screen max-w-md p-8 text-center">جارٍ تحميل الملف…</main>;
  if (!profile) return <main className="mx-auto min-h-screen max-w-md p-8 text-center">لم يُعثر على ملف العامل.</main>;

  return (
    <main dir={dir} className="mx-auto min-h-screen max-w-md bg-background pb-12">
      <header className="relative">
        <div className="h-36 bg-gradient-to-br from-stone-300 to-stone-100">{profile.coverUrl ? <img src={profileImageUrl(profile.coverUrl)} alt="" className="size-full object-cover" /> : null}</div>
        <Link to="/management/workers" className="absolute start-4 top-4 flex size-9 items-center justify-center rounded-full bg-card/90"><ArrowRight className="size-4 rtl:rotate-180" /></Link>
        <div className="px-5">
          <img src={profileImageUrl(profile.avatarUrl) || artisanAvatar} alt="" className="-mt-12 size-24 rounded-full border-4 border-background object-cover" />
          <h1 className="mt-2 text-2xl font-extrabold text-foreground">{profile.name}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{profile.city || "حرفي أثاث"}</p>
          {profile.bio ? <p className="mt-2 text-sm leading-relaxed text-secondary-foreground">{profile.bio}</p> : null}
          {profile.phone ? <a href={`tel:${profile.phone.replace(/\s/g, "")}`} className="mt-2 inline-block text-sm font-semibold text-primary">{profile.phone}</a> : null}
          <div className="mt-2 flex items-center gap-1 text-sm font-bold text-amber-700"><Star className="size-4 fill-current" />{average ? average.toFixed(1) : "—"} <span className="font-normal text-muted-foreground">({state?.reviews?.length ?? 0} تقييم)</span></div>
          <div className="mt-4 grid grid-cols-2 rounded-xl bg-surface p-1 text-center text-xs font-bold"><span className="rounded-lg bg-card py-2">المنشورات</span><span className="py-2 text-muted-foreground">معرض الأعمال</span></div>
        </div>
      </header>

      <section className="mt-5 space-y-3 px-5">
        <h2 className="text-lg font-extrabold">جدار الأعمال</h2>
        {wall.map((post) => (
          <article key={post.id} className="overflow-hidden rounded-2xl bg-card shadow-sm">
            <div className="flex items-center gap-2 p-3"><img src={profileImageUrl(profile.avatarUrl) || artisanAvatar} alt="" className="size-9 rounded-full object-cover" /><span className="text-sm font-bold">{profile.name}</span></div>
            {post.mediaUrl && post.mediaType === "video" ? <video controls playsInline className="aspect-video w-full bg-black object-cover" src={post.mediaUrl} /> :
              post.mediaUrl ? <img src={profileImageUrl(post.mediaUrl)} alt={post.caption} className="aspect-[4/3] w-full object-cover" /> : null}
            {editingPostId === post.id ? (
              <div className="space-y-2 p-3">
                <textarea value={editingCaption} maxLength={1000} onChange={(event) => setEditingCaption(event.target.value)} className="min-h-20 w-full rounded-xl border border-border p-3 text-sm" />
                <button type="button" onClick={() => void savePost(post.id)} disabled={!editingCaption.trim() || action.isPending} className="rounded-lg bg-foreground px-3 py-2 text-xs font-bold text-background">حفظ</button>
                <button type="button" onClick={() => setEditingPostId("")} className="ms-2 rounded-lg bg-surface px-3 py-2 text-xs font-bold">إلغاء</button>
              </div>
            ) : <p className="p-3 text-sm text-secondary-foreground">{post.caption}</p>}
            {"workerId" in post ? (
              <div className="flex flex-wrap items-center gap-2 px-3 pb-3">
                <button type="button" aria-pressed={post.likedByMe} onClick={() => void toggleLike(post.id)} className={`inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-bold ${post.likedByMe ? "bg-rose-100 text-rose-700" : "bg-surface"}`}>
                  <Heart className={`size-4 ${post.likedByMe ? "fill-current" : ""}`} /> إعجاب · {post.likeCount}
                </button>
                {ownState?.profile?.id === post.workerId ? (
                  <>
                    <button type="button" onClick={() => { setEditingPostId(post.id); setEditingCaption(post.caption); }} aria-label="تعديل المنشور" className="flex size-9 items-center justify-center rounded-full bg-surface"><Edit3 className="size-4" /></button>
                    <PostDeleteOptions hasImage={!!post.mediaUrl} hasText={!!post.caption.trim()} label="حذف المنشور" onDelete={(mode) => void deletePost(post.id, mode)} />
                  </>
                ) : profile.phone ? <a href={`tel:${profile.phone.replace(/\s/g, "")}`} className="ms-auto inline-flex items-center gap-1.5 rounded-full bg-foreground px-3 py-2 text-xs font-bold text-background"><Phone className="size-3.5" />اتصال</a> : null}
              </div>
            ) : null}
          </article>
        ))}
      </section>

      <section className="mt-6 px-5">
        <h2 className="text-lg font-extrabold">معرض الأعمال</h2>
        <div className="mt-3 grid grid-cols-2 gap-3">{portfolioItems.map((item) => <article key={item.id} className="overflow-hidden rounded-xl bg-card">
          <img src={item.image} alt="" className="aspect-square w-full object-cover" /><p className="p-2 text-xs font-bold">{item.titleKey}</p>
        </article>)}</div>
      </section>

      <section className="mt-6 space-y-2 px-5">
        <h2 className="text-lg font-extrabold">تقييمات الورشات</h2>
        {state?.reviews?.length ? state.reviews.map((review) => <article key={review.id} className="rounded-xl bg-card p-4">
          <p className="font-bold text-amber-700">{"★".repeat(review.rating)}{"☆".repeat(5 - review.rating)}</p><p className="mt-1 text-sm">{review.comment}</p>
        </article>) : <p className="rounded-xl bg-card p-4 text-sm text-muted-foreground">لا توجد تقييمات بعد.</p>}
        {ownState?.workshop && (
          <div className="rounded-xl bg-card p-4">
            <h3 className="text-sm font-bold">أضف تقييم ورشتك</h3>
            <div className="mt-2 flex gap-2">
              <select value={rating} onChange={(event) => setRating(event.target.value)} className="rounded-lg border border-border bg-background px-2 text-sm">
                {[5, 4, 3, 2, 1].map((value) => <option key={value} value={value}>{value} نجوم</option>)}
              </select>
              <input value={comment} onChange={(event) => setComment(event.target.value)} placeholder="تعليق مختصر" maxLength={1000} className="min-w-0 flex-1 rounded-lg border border-border bg-background px-3 text-sm" />
            </div>
            <button type="button" onClick={() => void submitReview()} disabled={action.isPending || !comment.trim()} className="mt-3 w-full rounded-lg bg-foreground py-2.5 text-xs font-bold text-background disabled:opacity-50">حفظ التقييم</button>
            {reviewStatus && <p role="status" className="mt-2 text-xs text-muted-foreground">{reviewStatus}</p>}
          </div>
        )}
      </section>

      <section className="mt-6 space-y-2 px-5">
        <h2 className="text-lg font-extrabold">علاقاتي</h2>
        {(state?.relations ?? []).map((relation) => relation.workshop && <div key={relation.workshop.id} className="rounded-xl bg-card p-3 text-sm font-semibold">{relation.workshop.name}</div>)}
      </section>
    </main>
  );
}
