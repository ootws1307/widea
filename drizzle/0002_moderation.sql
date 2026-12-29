CREATE TABLE "member_block" (
	"member_id" text PRIMARY KEY NOT NULL,
	"reason" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "report" (
	"idea_id" text NOT NULL,
	"reporter_id" text NOT NULL,
	"reason" text NOT NULL,
	"note" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"resolved_at" timestamp,
	CONSTRAINT "report_idea_id_reporter_id_pk" PRIMARY KEY("idea_id","reporter_id")
);
--> statement-breakpoint
ALTER TABLE "idea" ADD COLUMN "hidden_at" timestamp;--> statement-breakpoint
ALTER TABLE "idea" ADD COLUMN "hidden_reason" text;--> statement-breakpoint
ALTER TABLE "member_block" ADD CONSTRAINT "member_block_member_id_user_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "report" ADD CONSTRAINT "report_idea_id_idea_id_fk" FOREIGN KEY ("idea_id") REFERENCES "public"."idea"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "report" ADD CONSTRAINT "report_reporter_id_user_id_fk" FOREIGN KEY ("reporter_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "report_open_idx" ON "report" USING btree ("created_at") WHERE "report"."resolved_at" is null;