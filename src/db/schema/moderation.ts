import { sql } from "drizzle-orm";
import { foreignKey, index, pgTable, primaryKey, text, timestamp } from "drizzle-orm/pg-core";
import { user } from "./auth";
import { idea, rating } from "./ideas";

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

/** The same for the note a member left with their rating of an idea. */
export const noteReport = pgTable(
  "note_report",
  {
    ideaId: text("idea_id").notNull(),
    authorId: text("author_id").notNull(),
    reporterId: text("reporter_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    reason: text("reason").notNull(),
    note: text("note"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    resolvedAt: timestamp("resolved_at"),
  },
  (table) => [
    primaryKey({ columns: [table.ideaId, table.authorId, table.reporterId] }),
    foreignKey({
      columns: [table.ideaId, table.authorId],
      foreignColumns: [rating.ideaId, rating.memberId],
      name: "note_report_rating_fk",
    }).onDelete("cascade"),
    index("note_report_open_idx").on(table.createdAt).where(sql`${table.resolvedAt} is null`),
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
