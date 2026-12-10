CREATE TABLE "sikai_progress" (
	"owner_id" text NOT NULL,
	"lesson" text NOT NULL,
	"read_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sikai_progress_owner_id_lesson_pk" PRIMARY KEY("owner_id","lesson")
);
--> statement-breakpoint
ALTER TABLE "sikai_progress" ADD CONSTRAINT "sikai_progress_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;