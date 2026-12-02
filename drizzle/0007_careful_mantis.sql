CREATE TABLE "discord_characters" (
	"discord_user_id" text NOT NULL,
	"character_id" integer NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "raid_signups" ADD COLUMN "character_id" integer;--> statement-breakpoint
ALTER TABLE "raid_signups" ADD COLUMN "link_locked" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "discord_characters" ADD CONSTRAINT "discord_characters_character_id_characters_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."characters"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "discord_characters_pair" ON "discord_characters" USING btree ("discord_user_id","character_id");--> statement-breakpoint
ALTER TABLE "raid_signups" ADD CONSTRAINT "raid_signups_character_id_characters_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."characters"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "raid_signups_character" ON "raid_signups" USING btree ("character_id");