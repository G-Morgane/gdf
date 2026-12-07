ALTER TABLE "talent_builds" ADD COLUMN IF NOT EXISTS "source_url" text;
--> statement-breakpoint
ALTER TABLE "rotations" ADD COLUMN IF NOT EXISTS "source_url" text;
