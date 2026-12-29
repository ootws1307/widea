import { sql } from "drizzle-orm";
import { index, pgTable, primaryKey, text, timestamp } from "drizzle-orm/pg-core";
import { user } from "./auth";
import { idea } from "./ideas";

/** One report per member and idea. It is open until a moderator decides. */
export const report = pgTable(
  "report",
  {
    ideaId: text("idea_id")
      .notNull()
      .references(() => idea.id, { onDelete: "cascade" }),
    reporterId: text("reporter_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    reason: text("reason").notNull(),
    note: text("note"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    resolvedAt: timestamp("resolved_at"),
  },
  (table) => [
    primaryKey({ columns: [table.ideaId, table.reporterId] }),
    index("report_open_idx").on(table.createdAt).where(sql`${table.resolvedAt} is null`),
  ],
);

/** Members in here cannot sign in or use tokens, and nothing of theirs is public. */
export const memberBlock = pgTable("member_block", {
  memberId: text("member_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  reason: text("reason").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});
