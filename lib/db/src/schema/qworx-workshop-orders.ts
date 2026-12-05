import {
  boolean,
  date,
  index,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { qworxProfiles, qworxWorkshops } from "./qworx";
import { qworxInventoryItems } from "./qworx-inventory";
import { qworxWorkshopModels } from "./qworx-workshop-models";

export type QworxOrderStageDestination = {
  stageKey: string;
  destination: "market" | "worker" | "sewing_partner";
  workerId?: string;
  partnerWorkshopId?: string;
  sewingOrderId?: string;
  partnerStatus?: "pending" | "accepted" | "rejected";
  rejectionReason?: string;
};

export const qworxWorkshopOrders = pgTable(
  "qworx_workshop_orders",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workshopId: uuid("workshop_id").notNull().references(() => qworxWorkshops.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    source: text("source").notNull().default("direct"),
    customerName: text("customer_name").notNull().default(""),
    customerPhone: text("customer_phone").notNull().default(""),
    customerAddress: text("customer_address").notNull().default(""),
    totalAmount: numeric("total_amount", { precision: 12, scale: 2 }).notNull().default("0"),
    depositAmount: numeric("deposit_amount", { precision: 12, scale: 2 }).notNull().default("0"),
    transportCostDzd: numeric("transport_cost_dzd", { precision: 12, scale: 2 }).notNull().default("0"),
    workshopModelId: uuid("workshop_model_id").references(() => qworxWorkshopModels.id, { onDelete: "set null" }),
    modelName: text("model_name").notNull().default(""),
    shape: text("shape").notNull().default(""),
    shapes: jsonb("shapes").$type<string[]>().notNull().default([]),
    dimensions: text("dimensions").notNull().default(""),
    trackingToken: text("tracking_token"),
    specialty: text("specialty").notNull(),
    specialties: jsonb("specialties").$type<string[]>().notNull().default([]),
    notes: text("notes").notNull().default(""),
    deliveryDate: date("delivery_date", { mode: "string" }),
    priority: text("priority").notNull().default("normal"),
    assignmentMode: text("assignment_mode").notNull().default("open"),
    stageRoutingEnabled: boolean("stage_routing_enabled").notNull().default(false),
    stageDestinations: jsonb("stage_destinations")
      .$type<QworxOrderStageDestination[]>()
      .notNull()
      .default([]),
    status: text("status").notNull().default("available"),
    workerId: text("worker_id").references(() => qworxProfiles.id, { onDelete: "set null" }),
    quantity: numeric("quantity", { precision: 12, scale: 2 }).notNull().default("1"),
    productUnit: text("product_unit").notNull().default("قطعة"),
    producedQuantity: numeric("produced_quantity", { precision: 12, scale: 2 }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("qworx_workshop_orders_tracking_token_unique").on(table.trackingToken)],
);

export const qworxWorkshopOrderMaterials = pgTable(
  "qworx_workshop_order_materials",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orderId: uuid("order_id").notNull().references(() => qworxWorkshopOrders.id, { onDelete: "cascade" }),
    workshopId: uuid("workshop_id").notNull().references(() => qworxWorkshops.id, { onDelete: "cascade" }),
    inventoryItemId: uuid("inventory_item_id").references(() => qworxInventoryItems.id, { onDelete: "set null" }),
    itemName: text("item_name").notNull(),
    category: text("category").notNull(),
    unit: text("unit").notNull(),
    quantity: numeric("quantity", { precision: 12, scale: 2 }).notNull(),
    deductedAt: timestamp("deducted_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("qworx_workshop_order_material_unique").on(table.orderId, table.inventoryItemId),
    index("qworx_workshop_order_material_workshop_idx").on(table.workshopId, table.orderId),
  ],
);

export const qworxWorkshopOrderEvents = pgTable(
  "qworx_workshop_order_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orderId: uuid("order_id").notNull().references(() => qworxWorkshopOrders.id, { onDelete: "cascade" }),
    workshopId: uuid("workshop_id").notNull().references(() => qworxWorkshops.id, { onDelete: "cascade" }),
    actorId: text("actor_id").notNull(),
    actorName: text("actor_name").notNull(),
    status: text("status").notNull(),
    note: text("note").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("qworx_workshop_order_events_order_created_idx").on(table.orderId, table.createdAt),
    index("qworx_workshop_order_events_workshop_created_idx").on(table.workshopId, table.createdAt),
  ],
);

export type QworxWorkshopOrder = typeof qworxWorkshopOrders.$inferSelect;
export type QworxWorkshopOrderMaterial = typeof qworxWorkshopOrderMaterials.$inferSelect;
export type QworxWorkshopOrderEvent = typeof qworxWorkshopOrderEvents.$inferSelect;
