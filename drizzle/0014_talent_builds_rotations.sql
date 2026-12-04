CREATE TABLE IF NOT EXISTS "talent_builds" (
	"id" serial PRIMARY KEY NOT NULL,
	"class_name" text NOT NULL,
	"spec_slug" text NOT NULL,
	"title" text NOT NULL,
	"kind" text NOT NULL,
	"points" jsonb NOT NULL,
	"notes" text,
	"featured" boolean DEFAULT false NOT NULL,
	"author_id" text NOT NULL,
	"author_name" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "talent_builds_class_spec" ON "talent_builds" USING btree ("class_name","spec_slug");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "rotations" (
	"id" serial PRIMARY KEY NOT NULL,
	"class_name" text NOT NULL,
	"spec_slug" text NOT NULL,
	"title" text NOT NULL,
	"kind" text NOT NULL,
	"opener" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"priority" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"notes" text,
	"featured" boolean DEFAULT false NOT NULL,
	"author_id" text NOT NULL,
	"author_name" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "rotations_class_spec" ON "rotations" USING btree ("class_name","spec_slug");
