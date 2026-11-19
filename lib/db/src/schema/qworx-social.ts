import {
  index,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

import { qworxProfiles } from "./qworx";

export const qworxSavedProfiles = pgTable(
  "qworx_saved_profiles",
  {
    userId: text("user_id").notNull().references(() => qworxProfiles.id, { onDelete: "cascade" }),
    profileId: text("profile_id").notNull().references(() => qworxProfiles.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.profileId] })],
);

export const qworxFollows = pgTable(
  "qworx_follows",
  {
    followerId: text("follower_id").notNull().references(() => qworxProfiles.id, { onDelete: "cascade" }),
    followedProfileId: text("followed_profile_id").notNull().references(() => qworxProfiles.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.followerId, table.followedProfileId] }),
    index("qworx_follows_follower_created_idx").on(table.followerId, table.createdAt),
    index("qworx_follows_followed_idx").on(table.followedProfileId),
  ],
);

export const qworxConversations = pgTable(
  "qworx_conversations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    participantOneId: text("participant_one_id").notNull().references(() => qworxProfiles.id, { onDelete: "cascade" }),
    participantTwoId: text("participant_two_id").notNull().references(() => qworxProfiles.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("qworx_conversations_participants_unique").on(table.participantOneId, table.participantTwoId),
    index("qworx_conversations_participant_one_idx").on(table.participantOneId, table.updatedAt),
    index("qworx_conversations_participant_two_idx").on(table.participantTwoId, table.updatedAt),
  ],
);

export const qworxMessages = pgTable(
  "qworx_messages",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    conversationId: uuid("conversation_id").notNull().references(() => qworxConversations.id, { onDelete: "cascade" }),
    senderId: text("sender_id").notNull().references(() => qworxProfiles.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    readAt: timestamp("read_at", { withTimezone: true }),
  },
  (table) => [
    index("qworx_messages_conversation_created_idx").on(table.conversationId, table.createdAt),
  ],
);

export const qworxStories = pgTable(
  "qworx_stories",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    authorId: text("author_id").notNull().references(() => qworxProfiles.id, { onDelete: "cascade" }),
    caption: text("caption").notNull().default(""),
    mediaUrl: text("media_url").notNull(),
    mediaType: text("media_type").notNull(),
    visibility: text("visibility").notNull().default("public"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (table) => [
    index("qworx_stories_expiry_idx").on(table.expiresAt),
    index("qworx_stories_author_created_idx").on(table.authorId, table.createdAt),
    index("qworx_stories_visibility_expiry_idx").on(table.visibility, table.expiresAt),
  ],
);

export const qworxStoryViews = pgTable(
  "qworx_story_views",
  {
    storyId: uuid("story_id").notNull().references(() => qworxStories.id, { onDelete: "cascade" }),
    viewerId: text("viewer_id").notNull().references(() => qworxProfiles.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.storyId, table.viewerId] }),
    index("qworx_story_views_story_idx").on(table.storyId, table.createdAt),
  ],
);

export const qworxStoryReports = pgTable(
  "qworx_story_reports",
  {
    storyId: uuid("story_id").notNull().references(() => qworxStories.id, { onDelete: "cascade" }),
    reporterId: text("reporter_id").notNull().references(() => qworxProfiles.id, { onDelete: "cascade" }),
    reason: text("reason").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.storyId, table.reporterId] })],
);

export const qworxSupportRequests = pgTable("qworx_support_requests", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: text("user_id").notNull().references(() => qworxProfiles.id, { onDelete: "cascade" }),
  body: text("body").notNull(),
  status: text("status").notNull().default("open"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
