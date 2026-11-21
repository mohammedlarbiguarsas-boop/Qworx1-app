import { createInsertSchema } from "drizzle-zod";
import { sql } from "drizzle-orm";
import { date, index, numeric, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { z } from "zod/v4";

import { qworxProfiles, qworxWorkshops } from "./qworx";
import { qworxPurchaseOrders, qworxSupplierOffers } from "./qworx-inventory";
import { qworxSupplierProducts } from "./qworx-supplier-products";

export const qworxSupplierInvoices = pgTable(
  "qworx_supplier_invoices",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    supplierId: text("supplier_id")
      .notNull()
      .references(() => qworxProfiles.id, { onDelete: "cascade" }),
    workshopId: uuid("workshop_id").references(() => qworxWorkshops.id, { onDelete: "set null" }),
    purchaseOrderId: uuid("purchase_order_id")
      .references(() => qworxPurchaseOrders.id, { onDelete: "set null" }),
    invoiceNumber: text("invoice_number").notNull().default(""),
    idempotencyKey: text("idempotency_key"),
    customerName: text("customer_name").notNull(),
    description: text("description").notNull().default(""),
    totalAmount: numeric("total_amount", { precision: 12, scale: 2 }).notNull(),
    paidAmount: numeric("paid_amount", { precision: 12, scale: 2 }).notNull().default("0"),
    paymentMode: text("payment_mode").notNull().default("cash"),
    status: text("status").notNull().default("completed"),
    dueDate: date("due_date", { mode: "string" }),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("qworx_supplier_invoices_supplier_idx").on(table.supplierId, table.createdAt),
    uniqueIndex("qworx_supplier_invoices_idempotency_unique").on(table.idempotencyKey),
    uniqueIndex("qworx_supplier_invoices_purchase_order_unique").on(table.purchaseOrderId),
    uniqueIndex("qworx_supplier_invoices_workshop_number_unique")
      .on(table.supplierId, table.workshopId, table.invoiceNumber)
      .where(sql`${table.workshopId} IS NOT NULL AND ${table.invoiceNumber} <> ''`),
  ],
);

export const qworxSupplierInvoiceItems = pgTable(
  "qworx_supplier_invoice_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    invoiceId: uuid("invoice_id").notNull()
      .references(() => qworxSupplierInvoices.id, { onDelete: "cascade" }),
    offerId: uuid("offer_id")
      .references(() => qworxSupplierOffers.id, { onDelete: "set null" }),
    productId: uuid("product_id")
      .references(() => qworxSupplierProducts.id, { onDelete: "set null" }),
    materialName: text("material_name").notNull(),
    category: text("category").notNull(),
    unit: text("unit").notNull(),
    quantity: numeric("quantity", { precision: 12, scale: 2 }).notNull(),
    unitPrice: numeric("unit_price", { precision: 12, scale: 2 }).notNull(),
    totalAmount: numeric("total_amount", { precision: 12, scale: 2 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("qworx_supplier_invoice_items_invoice_idx").on(table.invoiceId)],
);

export const qworxWorkshopSuppliers = pgTable(
  "qworx_workshop_suppliers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workshopId: uuid("workshop_id").notNull()
      .references(() => qworxWorkshops.id, { onDelete: "cascade" }),
    supplierId: text("supplier_id").notNull()
      .references(() => qworxProfiles.id, { onDelete: "cascade" }),
    linkedAt: timestamp("linked_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("qworx_workshop_suppliers_pair_unique").on(table.workshopId, table.supplierId),
    index("qworx_workshop_suppliers_supplier_idx").on(table.supplierId, table.linkedAt),
  ],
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
