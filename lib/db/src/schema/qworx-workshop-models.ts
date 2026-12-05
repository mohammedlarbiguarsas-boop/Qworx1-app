import {
  jsonb,
  integer,
  index,
  numeric,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { qworxInventoryItems } from "./qworx-inventory";
import { qworxWorkshops } from "./qworx";

export type QworxWorkshopModelComponent = {
  id: string;
  name: string;
  defaultQuantity: number;
  length: number | null;
  lengthUnit: "cm" | "meter";
  laborCost: number;
  materialUse: Array<{
    materialKey: string;
    label?: string;
    quantity: number;
    unit: string;
    scaleWithLength?: boolean;
    unitCost?: number;
    inventoryItemId?: string | null;
  }>;
};

export const qworxWorkshopSalons = pgTable(
  "qworx_workshop_salons",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workshopId: uuid("workshop_id")
      .notNull()
      .references(() => qworxWorkshops.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("qworx_workshop_salons_workshop_idx").on(table.workshopId)],
);

export const qworxWorkshopModels = pgTable(
  "qworx_workshop_models",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workshopId: uuid("workshop_id")
      .notNull()
      .references(() => qworxWorkshops.id, { onDelete: "cascade" }),
    salonId: uuid("salon_id").references(() => qworxWorkshopSalons.id, {
      onDelete: "cascade",
    }),
    variantName: text("variant_name"),
    name: text("name"),
    type: text("type").notNull().default(""),
    typeLabel: text("type_label").notNull().default(""),
    sofaType: text("sofa_type").notNull(),
    standardLengthCm: integer("standard_length_cm"),
    standardWidthCm: integer("standard_width_cm"),
    seatCount: integer("seat_count"),
    woodQuantity: numeric("wood_quantity", { precision: 12, scale: 2 }).notNull().default("0"),
    fabricQuantity: numeric("fabric_quantity", { precision: 12, scale: 2 }).notNull().default("0"),
    foamQuantity: numeric("foam_quantity", { precision: 12, scale: 2 }).notNull().default("0"),
    glueQuantity: numeric("glue_quantity", { precision: 12, scale: 2 }).notNull().default("0"),
    agrafesQuantity: numeric("agrafes_quantity", { precision: 12, scale: 2 }).notNull().default("0"),
    laborCost: numeric("labor_cost", { precision: 12, scale: 2 }).notNull().default("0"),
    salePrice: numeric("sale_price", { precision: 12, scale: 2 }),
    category: text("category").notNull().default(""),
    components: jsonb("components").$type<QworxWorkshopModelComponent[]>().notNull().default([]),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("qworx_workshop_models_workshop_idx").on(table.workshopId)],
);

export const qworxWorkshopModelItems = pgTable(
  "qworx_workshop_model_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    modelId: uuid("model_id")
      .notNull()
      .references(() => qworxWorkshopModels.id, { onDelete: "cascade" }),
    materialId: uuid("material_id")
      .notNull()
      .references(() => qworxInventoryItems.id, { onDelete: "cascade" }),
    quantity: numeric("quantity", { precision: 14, scale: 4 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("qworx_workshop_model_items_unique").on(table.modelId, table.materialId),
    index("qworx_workshop_model_items_model_idx").on(table.modelId),
  ],
);

export const qworxWorkshopMaterialCosts = pgTable(
  "qworx_workshop_material_costs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workshopId: uuid("workshop_id")
      .notNull()
      .references(() => qworxWorkshops.id, { onDelete: "cascade" }),
    materialKey: text("material_key").notNull(),
    label: text("label").notNull().default(""),
    unit: text("unit").notNull(),
    unitCost: numeric("unit_cost", { precision: 14, scale: 4 }).notNull().default("0"),
    inventoryItemId: uuid("inventory_item_id").references(() => qworxInventoryItems.id, {
      onDelete: "set null",
    }),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("qworx_workshop_material_costs_unique").on(table.workshopId, table.materialKey),
  ],
);

export const insertQworxWorkshopModelSchema = createInsertSchema(qworxWorkshopModels).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export const insertQworxWorkshopSalonSchema = createInsertSchema(qworxWorkshopSalons).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export const insertQworxWorkshopMaterialCostSchema = createInsertSchema(
  qworxWorkshopMaterialCosts,
).omit({ id: true, updatedAt: true });

export type QworxWorkshopModel = typeof qworxWorkshopModels.$inferSelect;
export type QworxWorkshopSalon = typeof qworxWorkshopSalons.$inferSelect;
export type QworxWorkshopMaterialCost = typeof qworxWorkshopMaterialCosts.$inferSelect;
export type InsertQworxWorkshopModel = z.infer<typeof insertQworxWorkshopModelSchema>;
export type InsertQworxWorkshopSalon = z.infer<typeof insertQworxWorkshopSalonSchema>;
export type InsertQworxWorkshopMaterialCost = z.infer<
  typeof insertQworxWorkshopMaterialCostSchema
>;
