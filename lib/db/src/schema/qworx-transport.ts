import { date, index, numeric, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { qworxProfiles, qworxWorkshops } from "./qworx";
import { qworxWorkshopOrders } from "./qworx-workshop-orders";

export const qworxTransporterCodes = pgTable(
  "qworx_transporter_codes",
  {
    transporterId: text("transporter_id").primaryKey().references(() => qworxProfiles.id, { onDelete: "cascade" }),
    code: text("code").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("qworx_transporter_codes_code_unique").on(table.code)],
);

export const qworxTransportTrips = pgTable(
  "qworx_transport_trips",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    clientRequestId: uuid("client_request_id").notNull(),
    requesterId: text("requester_id").notNull().references(() => qworxProfiles.id, { onDelete: "cascade" }),
    requesterRole: text("requester_role").notNull(),
    requesterName: text("requester_name").notNull(),
    transporterId: text("transporter_id").references(() => qworxProfiles.id, { onDelete: "set null" }),
    workshopId: uuid("workshop_id").references(() => qworxWorkshops.id, { onDelete: "set null" }),
    requestType: text("request_type").notNull(),
    originWilaya: text("origin_wilaya").notNull(),
    destinationWilaya: text("destination_wilaya").notNull(),
    direction: text("direction").notNull(),
    scheduledDay: text("scheduled_day").notNull(),
    scheduledDate: date("scheduled_date", { mode: "string" }),
    itemDescription: text("item_description").notNull(),
    quantity: text("quantity").notNull().default("1"),
    payer: text("payer").notNull(),
    agreedAmount: numeric("agreed_amount", { precision: 12, scale: 2 }).notNull().default("0"),
    collectionMethod: text("collection_method").notNull().default("flexible"),
    collectionStatus: text("collection_status").notNull().default("pending"),
    status: text("status").notNull().default("available"),
    workshopOrderId: uuid("workshop_order_id").references(() => qworxWorkshopOrders.id, { onDelete: "set null" }),
    deliveredAt: timestamp("delivered_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("qworx_transport_trips_request_unique").on(table.requesterId, table.clientRequestId),
    index("qworx_transport_trips_market_idx").on(table.status, table.requestType, table.createdAt),
    index("qworx_transport_trips_transporter_idx").on(table.transporterId, table.createdAt),
    index("qworx_transport_trips_requester_idx").on(table.requesterId, table.createdAt),
  ],
);

export const qworxTransportTripEvents = pgTable(
  "qworx_transport_trip_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tripId: uuid("trip_id").notNull().references(() => qworxTransportTrips.id, { onDelete: "cascade" }),
    actorId: text("actor_id").notNull().references(() => qworxProfiles.id, { onDelete: "cascade" }),
    actorName: text("actor_name").notNull(),
    status: text("status").notNull(),
    note: text("note").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("qworx_transport_trip_events_trip_idx").on(table.tripId, table.createdAt)],
);

export type QworxTransportTrip = typeof qworxTransportTrips.$inferSelect;
export type QworxTransportTripEvent = typeof qworxTransportTripEvents.$inferSelect;
