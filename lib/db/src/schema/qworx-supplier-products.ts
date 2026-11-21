import { createInsertSchema } from "drizzle-zod";
import { boolean, index, numeric, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { z } from "zod/v4";

import { qworxProfiles } from "./qworx";

export const qworxSupplierProducts = pgTable(
  "qworx_supplier_products",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    supplierId: text("supplier_id")
      .notNull()
      .references(() => qworxProfiles.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    category: text("category").notNull(),
    mediaUrl: text("media_url").notNull(),
    description: text("description").notNull().default(""),
    details: text("details").notNull().default(""),
    unitPrice: numeric("unit_price", { precision: 12, scale: 2 }),
    specialOfferPrice: numeric("special_offer_price", { precision: 12, scale: 2 }),
    priceUnit: text("price_unit").notNull().default(""),
    priceHidden: boolean("price_hidden").notNull().default(false),
    quantity: numeric("quantity", { precision: 12, scale: 2 }).notNull().default("0"),
    availability: text("availability").notNull().default("inStock"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("qworx_supplier_products_supplier_idx").on(table.supplierId, table.createdAt)],
);

export const insertQworxSupplierProductSchema = createInsertSchema(qworxSupplierProducts).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertQworxSupplierProduct = z.infer<typeof insertQworxSupplierProductSchema>;
export type QworxSupplierProduct = typeof qworxSupplierProducts.$inferSelect;
