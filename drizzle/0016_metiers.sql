CREATE TABLE IF NOT EXISTS "craft_requests" (
	"id" serial PRIMARY KEY NOT NULL,
	"profession_name" text,
	"recipe_name" text NOT NULL,
	"wow_item_id" integer,
	"quantity" integer DEFAULT 1 NOT NULL,
	"note" text,
	"for_character" text,
	"requester_id" text NOT NULL,
	"requester_name" text NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"crafter_id" text,
	"crafter_name" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "craft_requests_status" ON "craft_requests" USING btree ("status","created_at");
--> statement-breakpoint
-- Recettes remontees sans nom de metier par une ancienne version de l'addon (doublons des recettes nommees)
DELETE FROM "recipes" WHERE "profession_name" = '';
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "recipe_spells" (
	"spell_id" integer PRIMARY KEY NOT NULL,
	"name_fr" text,
	"name_en" text,
	"icon" text,
	"reagents" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"effect" text,
	"found" boolean DEFAULT true NOT NULL,
	"fetched_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "recipe_spells_name_en" ON "recipe_spells" USING btree ("name_en");
