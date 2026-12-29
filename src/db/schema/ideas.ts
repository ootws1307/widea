import { relations, sql } from "drizzle-orm";
import {
  check,
  customType,
  index,
  integer,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import { OUTCOME_KEYS } from "../../lib/outcomes";
import { user } from "./auth";

const tsvector = customType<{ data: string }>({ dataType: () => "tsvector" });

export const idea = pgTable(
  "idea",
  {
    id: text("id").primaryKey(),
    slug: text("slug").notNull().unique(),
    authorId: text("author_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    summary: text("summary").notNull(),
    body: text("body").notNull(),
    /**
     * Where it was tried or is meant for: stack, versions, scale, limits. Empty
     * for ideas from before the site asked for it.
     */
    context: text("context").default("").notNull(),
    /** What the author measured. Nobody has checked it. */
    evidence: text("evidence"),
    /** Failed attempts are welcome: they spare others the detour. */
    outcome: text("outcome", { enum: OUTCOME_KEYS }).default("untried").notNull(),
    tags: text("tags").array().notNull(),
    /** One self-contained HTML document, only ever shown in a sandbox. */
    demoHtml: text("demo_html"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
    /** Set while a moderator keeps the idea off the site. */
    hiddenAt: timestamp("hidden_at"),
    hiddenReason: text("hidden_reason"),
    // idea_tag_text() is created by hand in the migration: Postgres has no
    // immutable way to join an array, and generated columns require one.
    search: tsvector("search")
      .notNull()
      .generatedAlwaysAs(
        sql`setweight(to_tsvector('english', title), 'A') || setweight(to_tsvector('english', idea_tag_text(tags)), 'B') || setweight(to_tsvector('english', summary), 'B') || setweight(to_tsvector('english', context), 'C') || setweight(to_tsvector('english', body), 'D')`,
      ),
  },
  (table) => [
    index("idea_search_idx").using("gin", table.search),
    index("idea_tags_idx").using("gin", table.tags),
    index("idea_author_idx").on(table.authorId),
    index("idea_created_idx").on(table.createdAt.desc()),
  ],
);

export const ideaImage = pgTable(
  "idea_image",
  {
    /** Also the file name in UPLOAD_DIR, without `.webp`. */
    id: text("id").primaryKey(),
    ideaId: text("idea_id")
      .notNull()
      .references(() => idea.id, { onDelete: "cascade" }),
    position: smallint("position").notNull(),
    width: integer("width").notNull(),
    height: integer("height").notNull(),
  },
  (table) => [index("idea_image_idea_idx").on(table.ideaId, table.position)],
);

export const rating = pgTable(
  "rating",
  {
    ideaId: text("idea_id")
      .notNull()
      .references(() => idea.id, { onDelete: "cascade" }),
    memberId: text("member_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    creativity: smallint("creativity").notNull(),
    practicality: smallint("practicality").notNull(),
    result: smallint("result").notNull(),
    /** Public: where the member tried the idea and what happened. */
    note: text("note"),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.ideaId, table.memberId] }),
    check(
      "rating_range",
      sql`${table.creativity} between 1 and 5 and ${table.practicality} between 1 and 5 and ${table.result} between 1 and 5`,
    ),
  ],
);

export const ideaRelations = relations(idea, ({ one, many }) => ({
  author: one(user, { fields: [idea.authorId], references: [user.id] }),
  images: many(ideaImage),
}));

export const ideaImageRelations = relations(ideaImage, ({ one }) => ({
  idea: one(idea, { fields: [ideaImage.ideaId], references: [idea.id] }),
}));
