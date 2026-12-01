import { getAuth } from "@clerk/express";
import { and, desc, eq, isNull, or, sql } from "drizzle-orm";
import { Router, type IRouter } from "express";

import {
  CreateQworxConversationBody,
  CreateQworxConversationResponse,
  GetQworxConversationMessagesParams,
  GetQworxConversationMessagesResponse,
  GetQworxConversationsResponse,
  MarkQworxConversationReadParams,
  MarkQworxConversationReadResponse,
  SendQworxMessageBody,
  SendQworxMessageParams,
  SendQworxMessageResponse,
} from "@workspace/api-zod";
import {
  db,
  qworxConversations,
  qworxMessages,
  qworxNotifications,
  qworxProfiles,
} from "@workspace/db";
import { messageSendRateLimit } from "../lib/rateLimits";

const router: IRouter = Router();

function getUserId(req: Parameters<Parameters<typeof router.get>[1]>[0]) {
  return getAuth(req).userId;
}

function conversationPeerId(userId: string) {
  return sql<string>`case when ${qworxConversations.participantOneId} = ${userId} then ${qworxConversations.participantTwoId} else ${qworxConversations.participantOneId} end`;
}

function conversationSummaryFields(userId: string) {
  return {
    id: qworxConversations.id,
    updatedAt: qworxConversations.updatedAt,
    participant: {
      id: qworxProfiles.id,
      role: qworxProfiles.role,
      name: qworxProfiles.name,
      avatarUrl: qworxProfiles.avatarUrl,
      city: qworxProfiles.city,
    },
    lastMessage: sql<{
      id: string;
      conversationId: string;
      senderId: string;
      body: string;
      createdAt: Date;
      readAt: Date | null;
    } | null>`(
      select json_build_object(
        'id', m.id,
        'conversationId', m.conversation_id,
        'senderId', m.sender_id,
        'body', m.body,
        'createdAt', m.created_at,
        'readAt', m.read_at
      )
      from qworx_messages m
      where m.conversation_id = ${qworxConversations.id}
      order by m.created_at desc
      limit 1
    )`,
    unreadCount: sql<number>`(
      select count(*)::int
      from qworx_messages m
      where m.conversation_id = ${qworxConversations.id}
        and m.sender_id <> ${userId}
        and m.read_at is null
    )`,
  };
}

async function getConversationSummary(userId: string, conversationId: string) {
  const [conversation] = await db.select(conversationSummaryFields(userId))
    .from(qworxConversations)
    .innerJoin(qworxProfiles, eq(qworxProfiles.id, conversationPeerId(userId)))
    .where(and(
      eq(qworxConversations.id, conversationId),
      or(
        eq(qworxConversations.participantOneId, userId),
        eq(qworxConversations.participantTwoId, userId),
      ),
    ));
  return conversation;
}

router.get("/qworx/conversations", async (req, res): Promise<void> => {
  const userId = getUserId(req);
  if (!userId) {
    res.status(401).json({ error: "Sign in required" });
    return;
  }
  const conversations = await db.select(conversationSummaryFields(userId))
    .from(qworxConversations)
    .innerJoin(qworxProfiles, eq(qworxProfiles.id, conversationPeerId(userId)))
    .where(or(
      eq(qworxConversations.participantOneId, userId),
      eq(qworxConversations.participantTwoId, userId),
    ))
    .orderBy(desc(qworxConversations.updatedAt))
    .limit(50);
  res.json(GetQworxConversationsResponse.parse({ conversations }));
});

router.post("/qworx/conversations", async (req, res): Promise<void> => {
  const userId = getUserId(req);
  if (!userId) {
    res.status(401).json({ error: "Sign in required" });
    return;
  }
  const parsed = CreateQworxConversationBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const profileId = parsed.data.profileId;
  if (profileId === userId) {
    res.status(400).json({ error: "Cannot start a conversation with yourself" });
    return;
  }
  const [profile] = await db.select({ id: qworxProfiles.id })
    .from(qworxProfiles).where(eq(qworxProfiles.id, profileId));
  if (!profile) {
    res.status(404).json({ error: "Profile not found" });
    return;
  }
  const [participantOneId, participantTwoId] = [userId, profileId].sort();
  await db.insert(qworxConversations).values({ participantOneId, participantTwoId })
    .onConflictDoNothing();
  const [conversation] = await db.select({ id: qworxConversations.id })
    .from(qworxConversations)
    .where(and(
      eq(qworxConversations.participantOneId, participantOneId),
      eq(qworxConversations.participantTwoId, participantTwoId),
    ));
  const summary = conversation ? await getConversationSummary(userId, conversation.id) : undefined;
  if (!summary) {
    res.status(500).json({ error: "Could not open conversation" });
    return;
  }
  res.json(CreateQworxConversationResponse.parse({ conversation: summary }));
});

router.get("/qworx/conversations/:conversationId/messages", async (req, res): Promise<void> => {
  const userId = getUserId(req);
  if (!userId) {
    res.status(401).json({ error: "Sign in required" });
    return;
  }
  const params = GetQworxConversationMessagesParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [conversation] = await db.select({ id: qworxConversations.id })
    .from(qworxConversations)
    .where(and(
      eq(qworxConversations.id, params.data.conversationId),
      or(
        eq(qworxConversations.participantOneId, userId),
        eq(qworxConversations.participantTwoId, userId),
      ),
    ));
  if (!conversation) {
    res.status(404).json({ error: "Conversation not found" });
    return;
  }
  const messages = await db.select().from(qworxMessages)
    .where(eq(qworxMessages.conversationId, conversation.id))
    .orderBy(desc(qworxMessages.createdAt)).limit(100);
  res.json(GetQworxConversationMessagesResponse.parse({
    conversationId: conversation.id,
    messages: messages.reverse(),
  }));
});

router.post(
  "/qworx/conversations/:conversationId/messages",
  messageSendRateLimit,
  async (req, res): Promise<void> => {
  const userId = getUserId(req);
  if (!userId) {
    res.status(401).json({ error: "Sign in required" });
    return;
  }
  const params = SendQworxMessageParams.safeParse(req.params);
  const body = SendQworxMessageBody.safeParse(req.body);
  if (!params.success || !body.success || !body.data.body.trim()) {
    res.status(400).json({ error: "Valid conversation and non-empty message are required" });
    return;
  }
  const [conversation] = await db.select().from(qworxConversations)
    .where(and(
      eq(qworxConversations.id, params.data.conversationId),
      or(
        eq(qworxConversations.participantOneId, userId),
        eq(qworxConversations.participantTwoId, userId),
      ),
    ));
  if (!conversation) {
    res.status(404).json({ error: "Conversation not found" });
    return;
  }
  const [profile] = await db.select({ name: qworxProfiles.name })
    .from(qworxProfiles).where(eq(qworxProfiles.id, userId));
  const recipientId = conversation.participantOneId === userId
    ? conversation.participantTwoId
    : conversation.participantOneId;
  const [recipient] = await db.select({ role: qworxProfiles.role })
    .from(qworxProfiles).where(eq(qworxProfiles.id, recipientId));
  if (!recipient) {
    res.status(404).json({ error: "Conversation recipient not found" });
    return;
  }
  const [message] = await db.transaction(async (tx) => {
    const [created] = await tx.insert(qworxMessages).values({
      conversationId: conversation.id,
      senderId: userId,
      body: body.data.body.trim(),
    }).returning();
    await tx.update(qworxConversations).set({ updatedAt: created.createdAt })
      .where(eq(qworxConversations.id, conversation.id));
    await tx.insert(qworxNotifications).values({
      recipientUserId: recipientId,
      recipientRole: recipient.role,
      actorName: profile?.name ?? "Qworx",
      kind: "new_message",
      title: "رسالة جديدة",
      body: created.body.slice(0, 120),
      href: `/messages?conversationId=${conversation.id}`,
    });
    return [created];
  });
  res.status(201).json(SendQworxMessageResponse.parse({ message }));
  },
);

router.patch("/qworx/conversations/:conversationId/read", async (req, res): Promise<void> => {
  const userId = getUserId(req);
  if (!userId) {
    res.status(401).json({ error: "Sign in required" });
    return;
  }
  const params = MarkQworxConversationReadParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [conversation] = await db.select({ id: qworxConversations.id })
    .from(qworxConversations)
    .where(and(
      eq(qworxConversations.id, params.data.conversationId),
      or(
        eq(qworxConversations.participantOneId, userId),
        eq(qworxConversations.participantTwoId, userId),
      ),
    ));
  if (!conversation) {
    res.status(404).json({ error: "Conversation not found" });
    return;
  }
  await db.update(qworxMessages).set({ readAt: new Date() })
    .where(and(
      eq(qworxMessages.conversationId, conversation.id),
      sql`${qworxMessages.senderId} <> ${userId}`,
      isNull(qworxMessages.readAt),
    ));
  res.json(MarkQworxConversationReadResponse.parse({ read: true }));
});

export default router;
