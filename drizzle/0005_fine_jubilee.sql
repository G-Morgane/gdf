CREATE TABLE "spec_bis" (
	"id" serial PRIMARY KEY NOT NULL,
	"spec_key" text NOT NULL,
	"slot" text NOT NULL,
	"position" integer NOT NULL,
	"rank_label" text NOT NULL,
	"item_id" integer NOT NULL,
	"source_type" text NOT NULL,
	"source_name" text,
	"zone_id" integer,
	"zone_name" text,
	"note" text,
	"synced_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "spec_bis" ADD CONSTRAINT "spec_bis_item_id_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "spec_bis_spec_slot_item" ON "spec_bis" USING btree ("spec_key","slot","item_id");--> statement-breakpoint
CREATE INDEX "spec_bis_spec" ON "spec_bis" USING btree ("spec_key");