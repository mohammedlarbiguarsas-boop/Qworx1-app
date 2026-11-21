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

import { qworxWorkshops } from "./qworx";

export const qworxWorkshopDebts = pgTable(
  "qworx_workshop_debts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workshopId: uuid("workshop_id").notNull().references(() => qworxWorkshops.id, { onDelete: "cascade" }),
    counterpartyName: text("counterparty_name").notNull(),
    counterpartyType: text("counterparty_type").notNull(),
    direction: text("direction").notNull(),
    supplierDebtId: uuid("supplier_debt_id"),
    invoiceId: uuid("invoice_id"),
    amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
    paidAmount: numeric("paid_amount", { precision: 12, scale: 2 }).notNull().default("0"),
    dueDate: date("due_date", { mode: "string" }).notNull(),
    lastReminderDate: date("last_reminder_date", { mode: "string" }),
    note: text("note").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("qworx_workshop_debts_due_idx").on(table.workshopId, table.dueDate),
    index("qworx_workshop_debts_created_idx").on(table.workshopId, table.createdAt),
    uniqueIndex("qworx_workshop_debts_supplier_debt_unique").on(table.supplierDebtId),
    uniqueIndex("qworx_workshop_debts_invoice_unique").on(table.invoiceId),
  ],
);

export const qworxWorkshopSales = pgTable(
  "qworx_workshop_sales",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workshopId: uuid("workshop_id").notNull().references(() => qworxWorkshops.id, { onDelete: "cascade" }),
    buyerName: text("buyer_name").notNull(),
    productType: text("product_type").notNull(),
    totalAmount: numeric("total_amount", { precision: 12, scale: 2 }).notNull(),
    paidAmount: numeric("paid_amount", { precision: 12, scale: 2 }).notNull().default("0"),
    paymentStatus: text("payment_status").notNull(),
    saleDate: date("sale_date", { mode: "string" }).notNull(),
    note: text("note").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("qworx_workshop_sales_created_idx").on(table.workshopId, table.createdAt)],
);

export const qworxWorkshopMoneyMovements = pgTable(
  "qworx_workshop_money_movements",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workshopId: uuid("workshop_id").notNull().references(() => qworxWorkshops.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
    reason: text("reason").notNull(),
    movementDate: date("movement_date", { mode: "string" }).notNull(),
    sourceType: text("source_type").notNull().default("manual"),
    sourceId: uuid("source_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("qworx_workshop_money_date_idx").on(table.workshopId, table.movementDate)],
);

export type QworxWorkshopDebt = typeof qworxWorkshopDebts.$inferSelect;
export type QworxWorkshopSale = typeof qworxWorkshopSales.$inferSelect;
export type QworxWorkshopMoneyMovement = typeof qworxWorkshopMoneyMovements.$inferSelect;
