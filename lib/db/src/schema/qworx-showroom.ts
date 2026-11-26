import {
  index,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { qworxProfiles } from "./qworx";

export const qworxShowroomInventory = pgTable(
  "qworx_showroom_inventory",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    showroomId: text("showroom_id")
      .notNull()
      .references(() => qworxProfiles.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    model: text("model").notNull().default(""),
    suitableFabric: text("suitable_fabric").notNull().default(""),
    availableColors: jsonb("available_colors").$type<string[]>().notNull().default([]),
    quantity: numeric("quantity", { precision: 12, scale: 2 }).notNull().default("0"),
    unit: text("unit").notNull().default("قطعة"),
    costPrice: numeric("cost_price", { precision: 12, scale: 2 }).notNull().default("0"),
    salePrice: numeric("sale_price", { precision: 12, scale: 2 }).notNull().default("0"),
    mediaUrl: text("media_url"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("qworx_showroom_inventory_owner_created_idx").on(table.showroomId, table.createdAt),
  ],
);

export const qworxShowroomOrders = pgTable(
  "qworx_showroom_orders",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    showroomId: text("showroom_id")
      .notNull()
      .references(() => qworxProfiles.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    status: text("status").notNull(),
    inventoryItemId: uuid("inventory_item_id").references(() => qworxShowroomInventory.id, {
      onDelete: "set null",
    }),
    counterpartyId: text("counterparty_id").references(() => qworxProfiles.id, {
      onDelete: "set null",
    }),
    counterpartyName: text("counterparty_name").notNull(),
    title: text("title").notNull(),
    quantity: numeric("quantity", { precision: 12, scale: 2 }).notNull(),
    totalAmount: numeric("total_amount", { precision: 12, scale: 2 }).notNull().default("0"),
    paidAmount: numeric("paid_amount", { precision: 12, scale: 2 }).notNull().default("0"),
    note: text("note").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    receivedAt: timestamp("received_at", { withTimezone: true }),
  },
  (table) => [
    index("qworx_showroom_orders_owner_created_idx").on(table.showroomId, table.createdAt),
    index("qworx_showroom_orders_counterparty_idx").on(table.counterpartyId, table.createdAt),
  ],
);

export const qworxShowroomInventoryMovements = pgTable(
  "qworx_showroom_inventory_movements",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    showroomId: text("showroom_id")
      .notNull()
      .references(() => qworxProfiles.id, { onDelete: "cascade" }),
    inventoryItemId: uuid("inventory_item_id").references(() => qworxShowroomInventory.id, {
      onDelete: "set null",
    }),
    orderId: uuid("order_id").references(() => qworxShowroomOrders.id, { onDelete: "set null" }),
    kind: text("kind").notNull(),
    quantity: numeric("quantity", { precision: 12, scale: 2 }).notNull(),
    note: text("note").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("qworx_showroom_inventory_movements_owner_created_idx").on(
      table.showroomId,
      table.createdAt,
    ),
  ],
);

export const qworxShowroomMoneyMovements = pgTable(
  "qworx_showroom_money_movements",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    showroomId: text("showroom_id")
      .notNull()
      .references(() => qworxProfiles.id, { onDelete: "cascade" }),
    orderId: uuid("order_id").references(() => qworxShowroomOrders.id, { onDelete: "set null" }),
    kind: text("kind").notNull(),
    amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
    reason: text("reason").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("qworx_showroom_money_owner_created_idx").on(table.showroomId, table.createdAt),
  ],
);

export const qworxShowroomDebts = pgTable(
  "qworx_showroom_debts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    showroomId: text("showroom_id")
      .notNull()
      .references(() => qworxProfiles.id, { onDelete: "cascade" }),
    orderId: uuid("order_id").references(() => qworxShowroomOrders.id, { onDelete: "set null" }),
    counterpartyId: text("counterparty_id").references(() => qworxProfiles.id, {
      onDelete: "set null",
    }),
    counterpartyName: text("counterparty_name").notNull(),
    direction: text("direction").notNull(),
    amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
    paidAmount: numeric("paid_amount", { precision: 12, scale: 2 }).notNull().default("0"),
    note: text("note").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("qworx_showroom_debts_owner_created_idx").on(table.showroomId, table.createdAt),
  ],
);

export type QworxShowroomInventoryItem = typeof qworxShowroomInventory.$inferSelect;
export type QworxShowroomOrder = typeof qworxShowroomOrders.$inferSelect;
export type QworxShowroomMoneyMovement = typeof qworxShowroomMoneyMovements.$inferSelect;
export type QworxShowroomDebt = typeof qworxShowroomDebts.$inferSelect;
