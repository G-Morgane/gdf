CREATE TABLE "wowhead_items" (
	"wow_item_id" integer PRIMARY KEY NOT NULL,
	"name" text,
	"icon" text,
	"quality" integer,
	"item_level" integer,
	"source_type" text,
	"source_name" text,
	"zone_id" integer,
	"zone_name" text,
	"found" boolean DEFAULT true NOT NULL,
	"fetched_at" timestamp DEFAULT now() NOT NULL
);
