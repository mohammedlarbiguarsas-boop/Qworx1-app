import {
  boolean,
  date,
  integer,
  jsonb,
  pgTable,
  index,
  numeric,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";

export const qworxProfiles = pgTable(
  "qworx_profiles",
  {
    id: text("id").primaryKey(),
    role: text("role").notNull(),
    name: text("name").notNull(),
    bio: text("bio").notNull().default(""),
    city: text("city").notNull().default(""),
    phone: text("phone").notNull().default(""),
    avatarUrl: text("avatar_url").notNull().default(""),
    coverUrl: text("cover_url").notNull().default(""),
    specialties: jsonb("specialties").$type<string[]>().notNull().default([]),
    socialLinks: jsonb("social_links").$type<Record<string, string>>().notNull().default({}),
    storeName: text("store_name").notNull().default(""),
    supplierCategory: text("supplier_category").notNull().default("general"),
    supplierPaymentTerms: jsonb("supplier_payment_terms").$type<string[]>().notNull().default([]),
    supplierDeliveryAvailable: boolean("supplier_delivery_available").notNull().default(false),
    supplierDeliveryDetails: text("supplier_delivery_details").notNull().default(""),
    profileDetails: jsonb("profile_details").$type<Record<string, unknown>>().notNull().default({}),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("qworx_profiles_role_updated_idx").on(table.role, table.updatedAt)],
);

export const qworxWorkshops = pgTable(
  "qworx_workshops",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    ownerId: text("owner_id").notNull().references(() => qworxProfiles.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    publicCode: text("public_code"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("qworx_workshops_owner_idx").on(table.ownerId),
    uniqueIndex("qworx_workshops_public_code_idx").on(table.publicCode),
  ],
);

export const qworxMemberships = pgTable(
  "qworx_memberships",
  {
    workshopId: uuid("workshop_id").notNull().references(() => qworxWorkshops.id, { onDelete: "cascade" }),
    workerId: text("worker_id").notNull().references(() => qworxProfiles.id, { onDelete: "cascade" }),
    workshopRoles: jsonb("workshop_roles").$type<string[]>().notNull().default([]),
    sewingRoles: jsonb("sewing_roles").$type<string[]>().notNull().default([]),
    canConfirmSewingReceipt: boolean("can_confirm_sewing_receipt").notNull().default(false),
    joinedAt: timestamp("joined_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.workshopId, table.workerId] })],
);

export const qworxInvites = pgTable("qworx_invites", {
  token: text("token").primaryKey(),
  workshopId: uuid("workshop_id").notNull().references(() => qworxWorkshops.id, { onDelete: "cascade" }),
  workerId: text("worker_id").references(() => qworxProfiles.id, { onDelete: "cascade" }),
  workshopRoles: jsonb("workshop_roles").$type<string[]>().notNull().default([]),
  sewingRoles: jsonb("sewing_roles").$type<string[]>().notNull().default([]),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  usedBy: text("used_by"),
});

export const qworxTasks = pgTable("qworx_tasks", {
  id: uuid("id").defaultRandom().primaryKey(),
  workshopId: uuid("workshop_id").notNull().references(() => qworxWorkshops.id, { onDelete: "cascade" }),
  batchId: uuid("batch_id"),
  title: text("title").notNull(),
  stage: text("stage").notNull().default("carcass"),
  workerId: text("worker_id").references(() => qworxProfiles.id, { onDelete: "set null" }),
  status: text("status").notNull().default("available"),
  payDzd: numeric("pay_dzd", { precision: 12, scale: 2, mode: "number" })
    .notNull()
    .default(0),
  workMode: text("work_mode").notNull().default("market"),
  pricingBasis: text("pricing_basis").notNull().default("unit"),
  unitNumber: integer("unit_number").notNull().default(1),
  unitCount: integer("unit_count").notNull().default(1),
  workshopOrderId: uuid("workshop_order_id"),
  workshopModelId: uuid("workshop_model_id"),
  bookedFor: date("booked_for", { mode: "string" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  settledAt: timestamp("settled_at", { withTimezone: true }),
}, (table) => [
  index("qworx_tasks_workshop_stage_status_idx").on(table.workshopId, table.stage, table.status),
  index("qworx_tasks_worker_payroll_idx").on(table.workerId, table.status, table.completedAt),
  index("qworx_tasks_batch_unit_idx").on(table.batchId, table.unitNumber),
]);

export const qworxApplications = pgTable("qworx_applications", {
  id: uuid("id").defaultRandom().primaryKey(),
  opportunityId: text("opportunity_id").notNull(),
  workerId: text("worker_id").notNull().references(() => qworxProfiles.id, { onDelete: "cascade" }),
  applicantName: text("applicant_name").notNull(),
  specialty: text("specialty").notNull(),
  message: text("message").notNull(),
  status: text("status").notNull().default("applied"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [uniqueIndex("qworx_applications_worker_opportunity_unique").on(table.workerId, table.opportunityId)]);

export const qworxPosts = pgTable(
  "qworx_posts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workerId: text("worker_id").notNull().references(() => qworxProfiles.id, { onDelete: "cascade" }),
    authorName: text("author_name").notNull().default(""),
    authorRole: text("author_role").notNull().default("worker"),
    authorSpecialties: jsonb("author_specialties").$type<string[]>().notNull().default([]),
    authorAvatarUrl: text("author_avatar_url").notNull().default(""),
    authorPhone: text("author_phone").notNull().default(""),
    authorCity: text("author_city").notNull().default(""),
    caption: text("caption").notNull().default(""),
    mediaUrl: text("media_url"),
    mediaType: text("media_type").notNull().default("photo"),
    shareCount: integer("share_count").notNull().default(0),
    isSponsored: boolean("is_sponsored").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("qworx_posts_worker_role_created_idx").on(table.workerId, table.authorRole, table.createdAt),
  ],
);

export const qworxPostComments = pgTable("qworx_post_comments", {
  id: uuid("id").defaultRandom().primaryKey(),
  postId: uuid("post_id").notNull().references(() => qworxPosts.id, { onDelete: "cascade" }),
  userId: text("user_id").notNull().references(() => qworxProfiles.id, { onDelete: "cascade" }),
  authorName: text("author_name").notNull(),
  authorAvatarUrl: text("author_avatar_url").notNull().default(""),
  body: text("body").notNull(),
  mediaUrl: text("media_url"),
  mediaType: text("media_type"),
  parentCommentId: uuid("parent_comment_id").references((): AnyPgColumn => qworxPostComments.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const qworxPostCommentLikes = pgTable(
  "qworx_post_comment_likes",
  {
    commentId: uuid("comment_id").notNull().references(() => qworxPostComments.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull().references(() => qworxProfiles.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.commentId, table.userId] })],
);

export const qworxPostLikes = pgTable("qworx_post_likes", {
  postId: uuid("post_id").notNull().references(() => qworxPosts.id, { onDelete: "cascade" }),
  userId: text("user_id").notNull().references(() => qworxProfiles.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [uniqueIndex("qworx_post_likes_post_user_unique").on(table.postId, table.userId)]);

export const qworxReviews = pgTable("qworx_reviews", {
  id: uuid("id").defaultRandom().primaryKey(),
  workshopId: uuid("workshop_id").notNull().references(() => qworxWorkshops.id, { onDelete: "cascade" }),
  workerId: text("worker_id").notNull().references(() => qworxProfiles.id, { onDelete: "cascade" }),
  reviewerId: text("reviewer_id").notNull().references(() => qworxProfiles.id, { onDelete: "cascade" }),
  rating: integer("rating").notNull(),
  comment: text("comment").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const qworxNotifications = pgTable("qworx_notifications", {
  id: uuid("id").defaultRandom().primaryKey(),
  recipientUserId: text("user_id").notNull().references(() => qworxProfiles.id, { onDelete: "cascade" }),
  recipientRole: text("recipient_role").notNull().default("legacy_unclassified"),
  actorName: text("actor_name").notNull(),
  kind: text("kind").notNull(),
  title: text("title").notNull(),
  body: text("body").notNull().default(""),
  href: text("href").notNull().default("/"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  readAt: timestamp("read_at", { withTimezone: true }),
}, (table) => [
  uniqueIndex("qworx_notifications_id_user_idx").on(table.id, table.recipientUserId),
  index("qworx_notifications_recipient_role_created_idx").on(
    table.recipientUserId,
    table.recipientRole,
    table.createdAt,
  ),
]);
