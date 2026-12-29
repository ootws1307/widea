CREATE TABLE "note_report" (
	"idea_id" text NOT NULL,
	"author_id" text NOT NULL,
	"reporter_id" text NOT NULL,
	"reason" text NOT NULL,
	"note" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"resolved_at" timestamp,
	CONSTRAINT "note_report_idea_id_author_id_reporter_id_pk" PRIMARY KEY("idea_id","author_id","reporter_id")
);
--> statement-breakpoint
ALTER TABLE "note_report" ADD CONSTRAINT "note_report_reporter_id_user_id_fk" FOREIGN KEY ("reporter_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "note_report" ADD CONSTRAINT "note_report_rating_fk" FOREIGN KEY ("idea_id","author_id") REFERENCES "public"."rating"("idea_id","member_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "note_report_open_idx" ON "note_report" USING btree ("created_at") WHERE "note_report"."resolved_at" is null;