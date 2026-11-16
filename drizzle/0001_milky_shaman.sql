ALTER TABLE "performance_advice" ADD COLUMN "tip" text;--> statement-breakpoint
ALTER TABLE "performance_advice" ADD COLUMN "impact" real DEFAULT 0 NOT NULL;