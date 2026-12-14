ALTER TABLE "recipe_spells" ADD COLUMN IF NOT EXISTS "profession_name" text;
--> statement-breakpoint
ALTER TABLE "recipe_spells" ADD COLUMN IF NOT EXISTS "item_id" integer;
--> statement-breakpoint
ALTER TABLE "recipe_spells" ADD COLUMN IF NOT EXISTS "quality" integer;
--> statement-breakpoint
ALTER TABLE "recipe_spells" ADD COLUMN IF NOT EXISTS "learned_at" integer;
--> statement-breakpoint
ALTER TABLE "recipe_spells" ADD COLUMN IF NOT EXISTS "skill_colors" jsonb;
--> statement-breakpoint
ALTER TABLE "recipe_spells" ADD COLUMN IF NOT EXISTS "trainer" boolean;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "recipe_spells_profession" ON "recipe_spells" USING btree ("profession_name");
--> statement-breakpoint
ALTER TABLE "recipe_spells" ADD COLUMN IF NOT EXISTS "forever" boolean;
--> statement-breakpoint
-- Fiches lues sur l'infobulle Forever avant le catalogue : deja verifiees
UPDATE "recipe_spells" SET "forever" = "found" WHERE "profession_name" IS NULL AND "forever" IS NULL;
--> statement-breakpoint
ALTER TABLE "recipe_spells" ADD COLUMN IF NOT EXISTS "sources" jsonb;
