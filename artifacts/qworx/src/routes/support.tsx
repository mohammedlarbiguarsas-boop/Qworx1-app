import { createFileRoute } from "@tanstack/react-router";
import { LifeBuoy, Send } from "lucide-react";
import { useState, type FormEvent } from "react";

import { QworxBottomNav } from "@/components/QworxBottomNav";
import { useI18n } from "@/lib/i18n";
import { useQworxState } from "@/lib/qworx";

export const Route = createFileRoute("/support")({
  head: () => ({ meta: [{ title: "الدعم الفني — Qworx" }] }),
  component: SupportPage,
});

function SupportPage() {
  const { dir } = useI18n();
  const { action } = useQworxState();
  const [body, setBody] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setSent(false);
    try {
      await action.mutateAsync({ data: { action: "createSupportRequest", data: { body: body.trim() } } });
      setBody("");
      setSent(true);
    } catch {
      setError("تعذر إرسال الطلب الآن. حاول مجدداً.");
    }
  };

  return (
    <div dir={dir} className="min-h-screen bg-background pb-24">
      <main className="mx-auto max-w-md px-5 pb-8 pt-6">
        <div className="flex size-12 items-center justify-center rounded-2xl bg-surface"><LifeBuoy className="size-6" /></div>
        <h1 className="mt-4 text-xl font-extrabold">الدعم الفني</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">اكتب المشكلة أو سؤالك وسنحتفظ بطلبك لمراجعته.</p>
        <form onSubmit={(event) => void submit(event)} className="mt-5 space-y-3">
          <textarea
            required
            minLength={10}
            maxLength={2000}
            rows={6}
            value={body}
            onChange={(event) => setBody(event.target.value)}
            placeholder="صف ما تحتاج المساعدة فيه…"
            className="w-full resize-none rounded-2xl border border-border bg-card p-3 text-sm outline-none focus:border-foreground"
          />
          {error ? <p role="alert" className="text-sm font-semibold text-destructive">{error}</p> : null}
          {sent ? <p role="status" className="text-sm font-semibold text-emerald-700">تم إرسال طلبك بنجاح.</p> : null}
          <button
            type="submit"
            disabled={action.isPending || body.trim().length < 10}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-foreground px-4 py-3 text-sm font-bold text-background disabled:opacity-50"
          >
            <Send className="size-4" /> إرسال الطلب
          </button>
        </form>
      </main>
      <QworxBottomNav active="home" />
    </div>
  );
}
