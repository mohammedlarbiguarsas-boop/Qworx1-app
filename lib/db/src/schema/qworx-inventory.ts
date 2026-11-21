import {
  date,
  numeric,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  index,
} from "drizzle-orm/pg-core";
import { qworxWorkshops } from "./qworx";
import { qworxSupplierProducts } from "./qworx-supplier-products";

export const qworxInventoryItems = pgTable("qworx_inventory_items", {
  id: uuid("id").defaultRandom().primaryKey(),
  workshopId: uuid("workshop_id").notNull().references(() => qworxWorkshops.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  category: text("category").notNull(),
  quantity: numeric("quantity", { precision: 12, scale: 2 }).notNull().default("0"),
  unit: text("unit").notNull(),
  minimumQuantity: numeric("minimum_quantity", { precision: 12, scale: 2 }).notNull().default("0"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const qworxInventoryMovements = pgTable("qworx_inventory_movements", {
  id: uuid("id").defaultRandom().primaryKey(),
  workshopId: uuid("workshop_id").notNull().references(() => qworxWorkshops.id, { onDelete: "cascade" }),
  itemId: uuid("item_id").notNull().references(() => qworxInventoryItems.id, { onDelete: "cascade" }),
  kind: text("kind").notNull(),
  quantity: numeric("quantity", { precision: 12, scale: 2 }).notNull(),
  note: text("note").notNull().default(""),
  referenceType: text("reference_type").notNull().default("manual"),
  referenceId: text("reference_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("qworx_inventory_movements_reference_item_unique").on(table.referenceId, table.itemId),
  index("qworx_inventory_movements_workshop_created_idx").on(table.workshopId, table.createdAt),
]);

export const qworxSupplierOffers = pgTable(
  "qworx_supplier_offers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    supplierId: text("supplier_id").notNull(),
    productId: uuid("product_id").references(() => qworxSupplierProducts.id, { onDelete: "cascade" }),
    supplierName: text("supplier_name").notNull(),
    materialName: text("material_name").notNull(),
    category: text("category").notNull(),
    unit: text("unit").notNull(),
    unitPrice: numeric("unit_price", { precision: 12, scale: 2 }).notNull(),
    quantity: numeric("quantity", { precision: 12, scale: 2 }).notNull().default("0"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("qworx_supplier_offers_product_unique").on(table.productId)],
);

export const qworxSupplierDebts = pgTable(
  "qworx_supplier_debts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    supplierId: text("supplier_id").notNull(),
    workshopId: uuid("workshop_id").notNull().references(() => qworxWorkshops.id, { onDelete: "cascade" }),
    invoiceId: uuid("invoice_id"),
    workshopDebtId: uuid("workshop_debt_id"),
    amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
    paidAmount: numeric("paid_amount", { precision: 12, scale: 2 }).notNull().default("0"),
    note: text("note").notNull().default(""),
    dueDate: date("due_date", { mode: "string" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("qworx_supplier_debts_supplier_workshop_idx").on(
      table.supplierId,
      table.workshopId,
      table.createdAt,
    ),
    uniqueIndex("qworx_supplier_debts_invoice_unique").on(table.invoiceId),
  ],
);

export const qworxPurchaseOrders = pgTable("qworx_purchase_orders", {
  id: uuid("id").defaultRandom().primaryKey(),
  workshopId: uuid("workshop_id").notNull().references(() => qworxWorkshops.id, { onDelete: "cascade" }),
  supplierId: text("supplier_id").notNull(),
  offerId: uuid("offer_id"),
  supplierName: text("supplier_name").notNull(),
  itemId: uuid("item_id").references(() => qworxInventoryItems.id, { onDelete: "set null" }),
  materialName: text("material_name").notNull(),
  category: text("category").notNull(),
  unit: text("unit").notNull(),
  quantity: numeric("quantity", { precision: 12, scale: 2 }).notNull(),
  totalPrice: numeric("total_price", { precision: 12, scale: 2 }).notNull(),
  commissionAmount: numeric("commission_amount", { precision: 12, scale: 2 }).notNull().default("0"),
  status: text("status").notNull().default("pending"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  receivedAt: timestamp("received_at", { withTimezone: true }),
});
