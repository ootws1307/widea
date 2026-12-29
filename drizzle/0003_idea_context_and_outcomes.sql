-- Reordered by hand: "search" reads "context", and dropping the column also drops
-- its index.
ALTER TABLE "idea" ADD COLUMN "context" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "idea" ADD COLUMN "evidence" text;--> statement-breakpoint
ALTER TABLE "idea" ADD COLUMN "outcome" text DEFAULT 'untried' NOT NULL;--> statement-breakpoint
ALTER TABLE "rating" ADD COLUMN "note" text;--> statement-breakpoint
ALTER TABLE "idea" drop column "search";--> statement-breakpoint
ALTER TABLE "idea" ADD COLUMN "search" "tsvector" GENERATED ALWAYS AS (setweight(to_tsvector('english', title), 'A') || setweight(to_tsvector('english', idea_tag_text(tags)), 'B') || setweight(to_tsvector('english', summary), 'B') || setweight(to_tsvector('english', context), 'C') || setweight(to_tsvector('english', body), 'D')) STORED NOT NULL;--> statement-breakpoint
CREATE INDEX "idea_search_idx" ON "idea" USING gin ("search");
