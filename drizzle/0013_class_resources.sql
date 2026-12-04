CREATE TABLE IF NOT EXISTS "class_resources" (
	"id" serial PRIMARY KEY NOT NULL,
	"class_name" text NOT NULL,
	"spec_slug" text,
	"category" text NOT NULL,
	"title" text NOT NULL,
	"url" text,
	"body" text,
	"pinned" boolean DEFAULT false NOT NULL,
	"author_id" text NOT NULL,
	"author_name" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "class_resources_class_spec" ON "class_resources" USING btree ("class_name","spec_slug");
