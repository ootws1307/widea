-- Joins tags for the generated search column. array_to_string() is only marked
-- stable because of element types whose text form can change; text[] is safe.
CREATE FUNCTION "idea_tag_text"(text[]) RETURNS text LANGUAGE sql IMMUTABLE PARALLEL SAFE
	AS $$ SELECT replace(array_to_string($1, ' '), '-', ' ') $$;
--> statement-breakpoint
CREATE TABLE "idea" (
	"id" text PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"author_id" text NOT NULL,
	"title" text NOT NULL,
	"summary" text NOT NULL,
	"body" text NOT NULL,
	"tags" text[] NOT NULL,
	"demo_html" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"search" "tsvector" GENERATED ALWAYS AS (setweight(to_tsvector('english', title), 'A') || setweight(to_tsvector('english', idea_tag_text(tags)), 'B') || setweight(to_tsvector('english', summary), 'B') || setweight(to_tsvector('english', body), 'D')) STORED NOT NULL,
	CONSTRAINT "idea_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "idea_image" (
	"id" text PRIMARY KEY NOT NULL,
	"idea_id" text NOT NULL,
	"position" smallint NOT NULL,
	"width" integer NOT NULL,
	"height" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rating" (
	"idea_id" text NOT NULL,
	"member_id" text NOT NULL,
	"creativity" smallint NOT NULL,
	"practicality" smallint NOT NULL,
	"result" smallint NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "rating_idea_id_member_id_pk" PRIMARY KEY("idea_id","member_id"),
	CONSTRAINT "rating_range" CHECK ("rating"."creativity" between 1 and 5 and "rating"."practicality" between 1 and 5 and "rating"."result" between 1 and 5)
);
--> statement-breakpoint
ALTER TABLE "idea" ADD CONSTRAINT "idea_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "idea_image" ADD CONSTRAINT "idea_image_idea_id_idea_id_fk" FOREIGN KEY ("idea_id") REFERENCES "public"."idea"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rating" ADD CONSTRAINT "rating_idea_id_idea_id_fk" FOREIGN KEY ("idea_id") REFERENCES "public"."idea"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rating" ADD CONSTRAINT "rating_member_id_user_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idea_search_idx" ON "idea" USING gin ("search");--> statement-breakpoint
CREATE INDEX "idea_tags_idx" ON "idea" USING gin ("tags");--> statement-breakpoint
CREATE INDEX "idea_author_idx" ON "idea" USING btree ("author_id");--> statement-breakpoint
CREATE INDEX "idea_created_idx" ON "idea" USING btree ("created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "idea_image_idea_idx" ON "idea_image" USING btree ("idea_id","position");