import {
  date,
  index,
  numeric,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { qworxProfiles, qworxWorkshops } from "./qworx";
import { qworxInventoryItems } from "./qworx-inventory";

export const qworxWorkshopOrders = pgTable("qworx_workshop_orders", {
  id: uuid("id").defaultRandom().primaryKey(),
  workshopId: uuid("workshop_id").notNull().references(() => qworxWorkshops.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  source: text("source").notNull().default("direct"),
  specialty: text("specialty").notNull(),
  notes: text("notes").notNull().default(""),
  deliveryDate: date("delivery_date", { mode: "string" }),
  priority: text("priority").notNull().default("normal"),
  assignmentMode: text("assignment_mode").notNull().default("open"),
  status: text("status").notNull().default("available"),
  workerId: text("worker_id").references(() => qworxProfiles.id, { onDelete: "set null" }),
  quantity: numeric("quantity", { precision: 12, scale: 2 }).notNull().default("1"),
  productUnit: text("product_unit").notNull().default("قطعة"),
  producedQuantity: numeric("produced_quantity", { precision: 12, scale: 2 }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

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
