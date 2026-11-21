import { createInsertSchema } from "drizzle-zod";
import { date, index, numeric, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { z } from "zod/v4";

import { qworxProfiles } from "./qworx";

export const qworxSupplierInvoices = pgTable(
  "qworx_supplier_invoices",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    supplierId: text("supplier_id")
      .notNull()
      .references(() => qworxProfiles.id, { onDelete: "cascade" }),
    invoiceNumber: text("invoice_number").notNull().default(""),
    customerName: text("customer_name").notNull(),
    description: text("description").notNull().default(""),
    totalAmount: numeric("total_amount", { precision: 12, scale: 2 }).notNull(),
    paidAmount: numeric("paid_amount", { precision: 12, scale: 2 }).notNull().default("0"),
    dueDate: date("due_date", { mode: "string" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("qworx_supplier_invoices_supplier_idx").on(table.supplierId, table.createdAt)],
);

export const qworxSupplierPayables = pgTable(
  "qworx_supplier_payables",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    supplierId: text("supplier_id")
      .notNull()
      .references(() => qworxProfiles.id, { onDelete: "cascade" }),
    providerName: text("provider_name").notNull(),
    amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
    paidAmount: numeric("paid_amount", { precision: 12, scale: 2 }).notNull().default("0"),
    note: text("note").notNull().default(""),
    dueDate: date("due_date", { mode: "string" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("qworx_supplier_payables_supplier_idx").on(table.supplierId, table.createdAt)],
);

export const qworxSupplierMoneyMovements = pgTable(
  "qworx_supplier_money_movements",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    supplierId: text("supplier_id")
      .notNull()
      .references(() => qworxProfiles.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
    reason: text("reason").notNull(),
    referenceType: text("reference_type").notNull().default("manual"),
    referenceId: text("reference_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("qworx_supplier_money_movements_supplier_idx").on(table.supplierId, table.createdAt)],
);

export const insertQworxSupplierInvoiceSchema = createInsertSchema(qworxSupplierInvoices).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export const insertQworxSupplierPayableSchema = createInsertSchema(qworxSupplierPayables).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export const insertQworxSupplierMoneyMovementSchema = createInsertSchema(qworxSupplierMoneyMovements).omit({
  id: true,
  createdAt: true,
});

export type InsertQworxSupplierInvoice = z.infer<typeof insertQworxSupplierInvoiceSchema>;
export type QworxSupplierInvoice = typeof qworxSupplierInvoices.$inferSelect;
export type InsertQworxSupplierPayable = z.infer<typeof insertQworxSupplierPayableSchema>;
export type QworxSupplierPayable = typeof qworxSupplierPayables.$inferSelect;
export type InsertQworxSupplierMoneyMovement = z.infer<typeof insertQworxSupplierMoneyMovementSchema>;
export type QworxSupplierMoneyMovement = typeof qworxSupplierMoneyMovements.$inferSelect;
