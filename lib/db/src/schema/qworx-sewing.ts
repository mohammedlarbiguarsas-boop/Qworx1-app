import {
  boolean,
  date,
  index,
  numeric,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

import { qworxProfiles, qworxWorkshops } from "./qworx";
import { qworxWorkshopOrders } from "./qworx-workshop-orders";

export const qworxSewingModels = pgTable(
  "qworx_sewing_models",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workshopId: uuid("workshop_id").notNull().references(() => qworxWorkshops.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    shape: text("shape").notNull().default(""),
    dimensions: text("dimensions").notNull().default(""),
    fabricLengthMeters: numeric("fabric_length_meters", { precision: 10, scale: 2 }).notNull().default("0"),
    requiresPadding: boolean("requires_padding").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("qworx_sewing_models_workshop_idx").on(table.workshopId, table.name),
  ],
);

export const qworxWorkshopPartners = pgTable(
  "qworx_workshop_partners",
  {
    sewingWorkshopId: uuid("sewing_workshop_id").notNull().references(() => qworxWorkshops.id, { onDelete: "cascade" }),
    partnerWorkshopId: uuid("partner_workshop_id").notNull().references(() => qworxWorkshops.id, { onDelete: "cascade" }),
    linkedAt: timestamp("linked_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.sewingWorkshopId, table.partnerWorkshopId] }),
    index("qworx_workshop_partners_partner_idx").on(table.partnerWorkshopId),
  ],
);

export const qworxSewingOrders = pgTable(
  "qworx_sewing_orders",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workshopId: uuid("workshop_id").notNull().references(() => qworxWorkshops.id, { onDelete: "cascade" }),
    partnerWorkshopId: uuid("partner_workshop_id").references(() => qworxWorkshops.id, { onDelete: "set null" }),
    sourceWorkshopOrderId: uuid("source_workshop_order_id").references(
      () => qworxWorkshopOrders.id,
      { onDelete: "set null" },
    ),
    sourceStageKey: text("source_stage_key"),
    rejectionReason: text("rejection_reason"),
    modelId: uuid("model_id").references(() => qworxSewingModels.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    modelName: text("model_name").notNull().default(""),
    shape: text("shape").notNull().default(""),
    dimensions: text("dimensions").notNull().default(""),
    quantity: numeric("quantity", { precision: 10, scale: 2 }).notNull().default("1"),
    fabricLengthMeters: numeric("fabric_length_meters", { precision: 10, scale: 2 }).notNull().default("0"),
    requiresPadding: boolean("requires_padding").notNull().default(false),
    notes: text("notes").notNull().default(""),
    deliveryDate: date("delivery_date", { mode: "string" }),
    currentStage: text("current_stage").notNull().default("cutting"),
    status: text("status").notNull().default("available"),
    workerId: text("worker_id").references(() => qworxProfiles.id, { onDelete: "set null" }),
    receivedAt: timestamp("received_at", { withTimezone: true }),
    receivedBy: text("received_by").references(() => qworxProfiles.id, { onDelete: "set null" }),
    receivedFabricLengthMeters: numeric("received_fabric_length_meters", { precision: 10, scale: 2 }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("qworx_sewing_orders_workshop_created_idx").on(table.workshopId, table.createdAt),
    index("qworx_sewing_orders_worker_status_idx").on(table.workerId, table.status),
  ],
);

export const qworxSewingOrderSteps = pgTable(
  "qworx_sewing_order_steps",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orderId: uuid("order_id").notNull().references(() => qworxSewingOrders.id, { onDelete: "cascade" }),
    workshopId: uuid("workshop_id").notNull().references(() => qworxWorkshops.id, { onDelete: "cascade" }),
    stage: text("stage").notNull(),
    workerId: text("worker_id").references(() => qworxProfiles.id, { onDelete: "set null" }),
    status: text("status").notNull().default("available"),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("qworx_sewing_order_stage_unique").on(table.orderId, table.stage),
    index("qworx_sewing_steps_workshop_idx").on(table.workshopId, table.createdAt),
  ],
);

export const qworxSewingWeeklyEntries = pgTable(
  "qworx_sewing_weekly_entries",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workshopId: uuid("workshop_id").notNull().references(() => qworxWorkshops.id, { onDelete: "cascade" }),
    orderId: uuid("order_id").notNull().references(() => qworxSewingOrders.id, { onDelete: "cascade" }),
    workerId: text("worker_id").notNull().references(() => qworxProfiles.id, { onDelete: "cascade" }),
    stage: text("stage").notNull(),
    quantity: numeric("quantity", { precision: 10, scale: 2 }).notNull().default("1"),
    workDate: date("work_date", { mode: "string" }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("qworx_sewing_weekly_workshop_date_idx").on(table.workshopId, table.workDate),
    index("qworx_sewing_weekly_worker_date_idx").on(table.workerId, table.workDate),
  ],
);
