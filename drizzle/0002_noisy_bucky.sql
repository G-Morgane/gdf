CREATE TABLE "bis_entries" (
	"id" serial PRIMARY KEY NOT NULL,
	"character_id" integer NOT NULL,
	"item_id" integer NOT NULL,
	"rank" integer DEFAULT 1 NOT NULL,
	"note" text,
	"obtained_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "items" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"slot" text,
	"item_level" integer,
	"quality" integer,
	"source" text,
	"wow_item_id" integer,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "loot_awards" (
	"id" serial PRIMARY KEY NOT NULL,
	"item_id" integer NOT NULL,
	"character_id" integer NOT NULL,
	"event_id" text,
	"kind" text DEFAULT 'bis' NOT NULL,
	"score" real,
	"note" text,
	"awarded_by" text,
	"awarded_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "characters" ADD COLUMN "spec_name" text;--> statement-breakpoint
ALTER TABLE "bis_entries" ADD CONSTRAINT "bis_entries_character_id_characters_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."characters"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bis_entries" ADD CONSTRAINT "bis_entries_item_id_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "loot_awards" ADD CONSTRAINT "loot_awards_item_id_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "loot_awards" ADD CONSTRAINT "loot_awards_character_id_characters_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."characters"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "loot_awards" ADD CONSTRAINT "loot_awards_event_id_raid_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."raid_events"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "bis_character_item" ON "bis_entries" USING btree ("character_id","item_id");--> statement-breakpoint
CREATE INDEX "bis_item" ON "bis_entries" USING btree ("item_id");--> statement-breakpoint
CREATE UNIQUE INDEX "items_name" ON "items" USING btree ("name");--> statement-breakpoint
CREATE INDEX "awards_character" ON "loot_awards" USING btree ("character_id");--> statement-breakpoint
CREATE INDEX "awards_item" ON "loot_awards" USING btree ("item_id");