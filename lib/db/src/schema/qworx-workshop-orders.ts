import {
  date,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { qworxProfiles, qworxWorkshops } from "./qworx";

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
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type QworxWorkshopOrder = typeof qworxWorkshopOrders.$inferSelect;
