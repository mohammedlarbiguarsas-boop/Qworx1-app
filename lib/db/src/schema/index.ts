// Export your models here. Add one export per file
// export * from "./posts";
//
// Each model/table should ideally be split into different files.
// Each model/table should define a Drizzle table, insert schema, and types:
//
//   import { pgTable, text, serial } from "drizzle-orm/pg-core";
//   import { createInsertSchema } from "drizzle-zod";
//   import { z } from "zod/v4";
//
//   export const postsTable = pgTable("posts", {
//     id: serial("id").primaryKey(),
//     title: text("title").notNull(),
//   });
//
//   export const insertPostSchema = createInsertSchema(postsTable).omit({ id: true });
//   export type InsertPost = z.infer<typeof insertPostSchema>;
//   export type Post = typeof postsTable.$inferSelect;

export * from "./qworx";
export * from "./qworx-inventory";
export * from "./qworx-social";
export * from "./qworx-finance";
export * from "./qworx-workshop-models";
export * from "./qworx-workforce";
export * from "./qworx-supplier-products";
export * from "./qworx-supplier-finance";
export * from "./qworx-workshop-orders";
export * from "./qworx-sewing";
export * from "./qworx-transport";
export * from "./qworx-showroom";