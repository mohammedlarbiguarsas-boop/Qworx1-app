import { useUser } from "@clerk/react";
import {
  getGetQworxConversationMessagesQueryKey,
  getGetQworxConversationsQueryKey,
  useCreateQworxConversation,
  useGetQworxConversationMessages,
  useGetQworxConversations,
  useMarkQworxConversationRead,
  useSendQworxMessage,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, MessageCircle, Send, UserRound } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";

import { QworxBottomNav } from "@/components/QworxBottomNav";
import { profileImageUrl } from "@/components/ProfileEditor";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/messages")({
  validateSearch: (search: Record<string, unknown>): { conversationId?: string; profileId?: string } => ({
    ...(typeof search["conversationId"] === "string" ? { conversationId: search["conversationId"] } : {}),
    ...(typeof search["profileId"] === "string" ? { profileId: search["profileId"] } : {}),
  }),
  head: () => ({ meta: [{ title: "الرسائل — Qworx" }] }),
  component: MessagesPage,
});

function MessagesPage() {
  const { dir, formatDate } = useI18n();
  const { conversationId, profileId } = Route.useSearch();
  const { isLoaded, isSignedIn, user } = useUser();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const createStarted = useRef<string | null>(null);
  const latestMessageRef = useRef<HTMLDivElement>(null);

  const conversationsQuery = useGetQworxConversations({
    query: {
      queryKey: [...getGetQworxConversationsQueryKey(), user?.id],
      enabled: isLoaded && !!isSignedIn,
      staleTime: 10_000,
      refetchInterval: 10_000,
      refetchOnMount: true,
      refetchOnWindowFocus: false,
    },
  });
  const messagesQuery = useGetQworxConversationMessages(conversationId ?? "", {
    query: {
      queryKey: [...getGetQworxConversationMessagesQueryKey(conversationId ?? ""), user?.id],
      enabled: isLoaded && !!isSignedIn && !!conversationId,
      staleTime: 0,
      refetchInterval: 2_000,
      refetchOnMount: "always",
      refetchOnWindowFocus: false,
    },
  });
  const createConversation = useCreateQworxConversation({
    mutation: {
      onSuccess: async ({ conversation }) => {
        await queryClient.invalidateQueries({ queryKey: getGetQworxConversationsQueryKey() });
        await navigate({ to: "/messages", search: { conversationId: conversation.id } });
      },
      onError: () => {
        createStarted.current = null;
        setError("تعذر فتح المحادثة. تحقق من الحساب ثم حاول مجدداً.");
      },
    },
  });
  const sendMessage = useSendQworxMessage({
    mutation: {
      onSuccess: async () => {
        setBody("");
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: getGetQworxConversationMessagesQueryKey(conversationId ?? "") }),
          queryClient.invalidateQueries({ queryKey: getGetQworxConversationsQueryKey() }),
        ]);
      },
      onError: () => setError("تعذر إرسال الرسالة. حاول مجدداً."),
    },
  });
  const markRead = useMarkQworxConversationRead();

  useEffect(() => {
    if (!profileId) {
      createStarted.current = null;
      return;
    }
    if (isSignedIn && profileId && !conversationId && createStarted.current !== profileId) {
      createStarted.current = profileId;
      createConversation.mutate({ data: { profileId } });
    }
  }, [conversationId, createConversation, isSignedIn, profileId]);

  useEffect(() => {
    if (isSignedIn && conversationId) {
      markRead.mutate({ conversationId });
    }
  // Mark once when opening a conversation; polling refreshes the unread count separately.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId, isSignedIn]);

  useEffect(() => {
    latestMessageRef.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [messagesQuery.data?.messages.length, conversationId]);

  const send = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    const message = body.trim();
    if (!conversationId || !message || sendMessage.isPending) return;
    sendMessage.mutate({ conversationId, data: { body: message } });
  };

  const conversations = conversationsQuery.data?.conversations ?? [];
  const messages = messagesQuery.data?.messages ?? [];
  const activeConversation = conversations.find((conversation) => conversation.id === conversationId);

  return (
    <div dir={dir} className="min-h-screen bg-background pb-24">
      <main className="mx-auto flex min-h-[calc(100dvh-3rem)] max-w-md flex-col px-4 pb-4 pt-4">
        {conversationId ? (
          <>
            <header className="flex items-center gap-3 border-b border-border pb-3">
              <Link to="/messages" aria-label="العودة إلى المحادثات" className="flex size-9 items-center justify-center rounded-full bg-surface">
                <ArrowRight className="size-4 rtl:rotate-180" />
              </Link>
              {activeConversation?.participant.avatarUrl ? (
                <img src={profileImageUrl(activeConversation.participant.avatarUrl)} alt="" className="size-9 rounded-full object-cover" />
              ) : <span className="flex size-9 items-center justify-center rounded-full bg-surface"><UserRound className="size-4" /></span>}
              <div className="min-w-0">
                <h1 className="truncate text-sm font-extrabold">{activeConversation?.participant.name ?? "محادثة"}</h1>
                <p className="text-[10px] text-muted-foreground">{activeConversation?.participant.city || activeConversation?.participant.role}</p>
              </div>
            </header>
            <section aria-label="الرسائل" className="flex-1 space-y-2 overflow-y-auto py-4">
              {messagesQuery.isLoading ? <p className="text-center text-sm text-muted-foreground">جارٍ تحميل الرسائل…</p> : null}
              {messages.map((message) => {
                const mine = message.senderId === user?.id;
                return (
                  <div key={message.id} className={`flex ${mine ? "justify-start" : "justify-end"}`}>
                    <div className={`max-w-[82%] rounded-2xl px-3 py-2 ${mine ? "bg-foreground text-background" : "bg-surface text-foreground"}`}>
                      <p className="whitespace-pre-wrap break-words text-sm">{message.body}</p>
                      <time className={`mt-1 block text-[9px] ${mine ? "text-background/60" : "text-muted-foreground"}`}>
                        {formatDate(new Date(message.createdAt))}
                      </time>
                    </div>
                  </div>
                );
              })}
              <div ref={latestMessageRef} />
              {!messages.length && !messagesQuery.isLoading ? <p className="pt-10 text-center text-sm text-muted-foreground">ابدأ المحادثة برسالة.</p> : null}
            </section>
            <form onSubmit={send} className="flex items-end gap-2 border-t border-border pt-3">
              <textarea
                value={body}
                onChange={(event) => setBody(event.target.value)}
                maxLength={2000}
                rows={2}
                placeholder="اكتب رسالة…"
                aria-label="اكتب رسالة"
                className="min-h-11 flex-1 resize-none rounded-2xl border border-border bg-card px-3 py-2 text-sm outline-none focus:border-foreground"
              />
              <button
                type="submit"
                disabled={!body.trim() || sendMessage.isPending}
                aria-label="إرسال الرسالة"
                className="flex size-11 items-center justify-center rounded-full bg-foreground text-background disabled:opacity-50"
              >
                <Send className="size-4" />
              </button>
            </form>
            {error ? <p role="alert" className="pt-2 text-center text-xs font-semibold text-destructive">{error}</p> : null}
          </>
        ) : (
          <>
            <h1 className="text-xl font-extrabold">الرسائل</h1>
            {error ? <p role="alert" className="mt-3 text-sm text-destructive">{error}</p> : null}
            {createConversation.isPending ? <p className="mt-6 text-center text-sm text-muted-foreground">جارٍ فتح المحادثة…</p> : null}
            {conversationsQuery.isLoading ? <p className="mt-6 text-center text-sm text-muted-foreground">جارٍ تحميل المحادثات…</p> : null}
            {conversations.length ? (
              <div className="mt-4 space-y-2">
                {conversations.map((conversation) => (
                  <Link
                    key={conversation.id}
                    to="/messages"
                    search={{ conversationId: conversation.id }}
                    className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3"
                  >
                    {conversation.participant.avatarUrl ? (
                      <img src={profileImageUrl(conversation.participant.avatarUrl)} alt="" className="size-11 rounded-full object-cover" />
                    ) : <span className="flex size-11 items-center justify-center rounded-full bg-surface"><UserRound className="size-5" /></span>}
                    <span className="min-w-0 flex-1">
                      <strong className="block truncate text-sm">{conversation.participant.name}</strong>
                      <span className="block truncate text-xs text-muted-foreground">{conversation.lastMessage?.body ?? "لا توجد رسائل بعد"}</span>
                    </span>
                    {conversation.unreadCount > 0 ? <span className="flex size-5 items-center justify-center rounded-full bg-foreground text-[10px] font-bold text-background">{conversation.unreadCount}</span> : null}
                  </Link>
                ))}
              </div>
            ) : null}
            {!conversations.length && !conversationsQuery.isLoading && !createConversation.isPending ? (
              <div className="mt-12 text-center">
                <MessageCircle className="mx-auto size-8 text-muted-foreground" />
                <p className="mt-3 text-sm font-semibold">لا توجد محادثات بعد.</p>
                <Link to="/search" className="mt-3 inline-block text-sm font-bold text-primary">ابحث عن حساب لبدء محادثة</Link>
              </div>
            ) : null}
          </>
        )}
      </main>
      <QworxBottomNav active="home" />
    </div>
  );
}
