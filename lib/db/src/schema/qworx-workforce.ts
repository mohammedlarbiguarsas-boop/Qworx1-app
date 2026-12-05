import { createInsertSchema } from "drizzle-zod";
import {
  boolean,
  integer,
  jsonb,
  numeric,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { z } from "zod/v4";
import { qworxWorkshopModels } from "./qworx-workshop-models";
import { qworxWorkshops } from "./qworx";
import { qworxSewingModels } from "./qworx-sewing";

export type QworxWorkshopWorkMode =
  "market" | "assigned" | "self_report" | "owner_record";
export type QworxWorkshopStage = {
  key: string;
  label: string;
  position: number;
  active: boolean;
  workMode: QworxWorkshopWorkMode;
};

export const qworxWorkshopSettings = pgTable("qworx_workshop_settings", {
  workshopId: uuid("workshop_id")
    .primaryKey()
    .references(() => qworxWorkshops.id, { onDelete: "cascade" }),
  stages: jsonb("stages").$type<QworxWorkshopStage[]>().notNull().default([]),
  hasSewingDepartment: boolean("has_sewing_department").notNull().default(false),
  defaultSewingPartnerId: uuid("default_sewing_partner_id").references(
    () => qworxWorkshops.id,
    { onDelete: "set null" },
  ),
  payrollPeriod: text("payroll_period").notNull().default("weekly"),
  payrollStartDay: integer("payroll_start_day").notNull().default(6),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const qworxWorkshopStagePrices = pgTable(
  "qworx_workshop_stage_prices",
  {
    workshopId: uuid("workshop_id")
      .notNull()
      .references(() => qworxWorkshops.id, { onDelete: "cascade" }),
    stageKey: text("stage_key").notNull(),
    basis: text("basis").notNull().default("unit"),
    priceDzd: numeric("price_dzd", { precision: 12, scale: 2, mode: "number" })
      .notNull()
      .default(0),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.workshopId, table.stageKey] })],
);

export const qworxWorkshopModelStagePrices = pgTable(
  "qworx_workshop_model_stage_prices",
  {
    modelId: uuid("model_id")
      .notNull()
      .references(() => qworxWorkshopModels.id, { onDelete: "cascade" }),
    stageKey: text("stage_key").notNull(),
    basis: text("basis").notNull().default("unit"),
    priceDzd: numeric("price_dzd", { precision: 12, scale: 2, mode: "number" })
      .notNull()
      .default(0),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.modelId, table.stageKey] })],
);

export const qworxSewingModelStagePrices = pgTable(
  "qworx_sewing_model_stage_prices",
  {
    modelId: uuid("model_id")
      .notNull()
      .references(() => qworxSewingModels.id, { onDelete: "cascade" }),
    stageKey: text("stage_key").notNull(),
    basis: text("basis").notNull().default("unit"),
    priceDzd: numeric("price_dzd", { precision: 12, scale: 2, mode: "number" })
      .notNull()
      .default(0),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.modelId, table.stageKey] })],
);

export const insertWorkshopSettingsSchema = createInsertSchema(
  qworxWorkshopSettings,
);
export type InsertWorkshopSettings = z.infer<
  typeof insertWorkshopSettingsSchema
>;
export type WorkshopSettings = typeof qworxWorkshopSettings.$inferSelect;
export type WorkshopStagePrice = typeof qworxWorkshopStagePrices.$inferSelect;
export type WorkshopModelStagePrice =
  typeof qworxWorkshopModelStagePrices.$inferSelect;
export type SewingModelStagePrice =
  typeof qworxSewingModelStagePrices.$inferSelect;
