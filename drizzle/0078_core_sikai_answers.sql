CREATE TABLE "sikai_answers" (
	"owner_id" text NOT NULL,
	"lesson" text NOT NULL,
	"quiz" text NOT NULL,
	"version" text NOT NULL,
	"answer" integer NOT NULL,
	"correct" boolean NOT NULL,
	"answered_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sikai_answers_owner_id_lesson_quiz_pk" PRIMARY KEY("owner_id","lesson","quiz")
);
--> statement-breakpoint
ALTER TABLE "sikai_answers" ADD CONSTRAINT "sikai_answers_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;