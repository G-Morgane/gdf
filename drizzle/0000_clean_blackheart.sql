CREATE TABLE "character_snapshots" (
	"id" serial PRIMARY KEY NOT NULL,
	"character_id" integer NOT NULL,
	"taken_at" timestamp DEFAULT now() NOT NULL,
	"level" integer,
	"average_item_level" real,
	"equipment" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"professions" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"source" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "characters" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"realm" text DEFAULT 'forever' NOT NULL,
	"class_name" text,
	"race" text,
	"level" integer,
	"guild_rank" text,
	"guild_rank_index" integer,
	"note" text,
	"officer_note" text,
	"owner_discord_id" text,
	"is_main" boolean DEFAULT false NOT NULL,
	"average_item_level" real,
	"equipment" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"source" text DEFAULT 'addon' NOT NULL,
	"last_seen_at" timestamp,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "log_reports" (
	"code" text PRIMARY KEY NOT NULL,
	"title" text,
	"zone_name" text,
	"start_at" timestamp,
	"end_at" timestamp,
	"event_id" text,
	"raw" jsonb,
	"synced_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "performance_advice" (
	"id" serial PRIMARY KEY NOT NULL,
	"report_code" text NOT NULL,
	"character_name" text NOT NULL,
	"severity" text NOT NULL,
	"rule" text NOT NULL,
	"message" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "player_performances" (
	"id" serial PRIMARY KEY NOT NULL,
	"report_code" text NOT NULL,
	"fight_id" integer NOT NULL,
	"encounter_name" text,
	"character_name" text NOT NULL,
	"class_name" text,
	"spec_name" text,
	"role" text,
	"metric" text NOT NULL,
	"amount" real,
	"parse_percent" real,
	"ilvl_parse_percent" real,
	"deaths" integer DEFAULT 0 NOT NULL,
	"active_percent" real,
	"details" jsonb DEFAULT '{}'::jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "professions" (
	"id" serial PRIMARY KEY NOT NULL,
	"character_id" integer NOT NULL,
	"name" text NOT NULL,
	"skill_line_id" integer,
	"skill" integer DEFAULT 0 NOT NULL,
	"max_skill" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "raid_compositions" (
	"id" serial PRIMARY KEY NOT NULL,
	"event_id" text NOT NULL,
	"groups" jsonb NOT NULL,
	"bench" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"score" real,
	"created_by" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "raid_events" (
	"id" text PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"start_at" timestamp NOT NULL,
	"end_at" timestamp,
	"leader_name" text,
	"channel_id" text,
	"template_id" text,
	"raw" jsonb NOT NULL,
	"synced_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "raid_signups" (
	"id" text PRIMARY KEY NOT NULL,
	"event_id" text NOT NULL,
	"discord_user_id" text,
	"name" text NOT NULL,
	"class_name" text,
	"spec_name" text,
	"role" text,
	"status" text,
	"position" integer,
	"signed_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "recipes" (
	"id" serial PRIMARY KEY NOT NULL,
	"character_id" integer NOT NULL,
	"profession_name" text NOT NULL,
	"recipe_id" integer,
	"recipe_name" text NOT NULL,
	"item_id" integer,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" text PRIMARY KEY NOT NULL,
	"username" text NOT NULL,
	"avatar" text,
	"is_officer" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"last_login_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "character_snapshots" ADD CONSTRAINT "character_snapshots_character_id_characters_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."characters"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "characters" ADD CONSTRAINT "characters_owner_discord_id_users_id_fk" FOREIGN KEY ("owner_discord_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "log_reports" ADD CONSTRAINT "log_reports_event_id_raid_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."raid_events"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "performance_advice" ADD CONSTRAINT "performance_advice_report_code_log_reports_code_fk" FOREIGN KEY ("report_code") REFERENCES "public"."log_reports"("code") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_performances" ADD CONSTRAINT "player_performances_report_code_log_reports_code_fk" FOREIGN KEY ("report_code") REFERENCES "public"."log_reports"("code") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "professions" ADD CONSTRAINT "professions_character_id_characters_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."characters"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "raid_compositions" ADD CONSTRAINT "raid_compositions_event_id_raid_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."raid_events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "raid_signups" ADD CONSTRAINT "raid_signups_event_id_raid_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."raid_events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recipes" ADD CONSTRAINT "recipes_character_id_characters_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."characters"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "snapshots_character_taken" ON "character_snapshots" USING btree ("character_id","taken_at");--> statement-breakpoint
CREATE UNIQUE INDEX "characters_name_realm" ON "characters" USING btree ("name","realm");--> statement-breakpoint
CREATE INDEX "perf_report_fight" ON "player_performances" USING btree ("report_code","fight_id");--> statement-breakpoint
CREATE INDEX "perf_character" ON "player_performances" USING btree ("character_name");--> statement-breakpoint
CREATE UNIQUE INDEX "professions_character_name" ON "professions" USING btree ("character_id","name");--> statement-breakpoint
CREATE INDEX "raid_events_start" ON "raid_events" USING btree ("start_at");--> statement-breakpoint
CREATE INDEX "raid_signups_event" ON "raid_signups" USING btree ("event_id");--> statement-breakpoint
CREATE UNIQUE INDEX "recipes_character_recipe" ON "recipes" USING btree ("character_id","profession_name","recipe_name");--> statement-breakpoint
CREATE INDEX "recipes_name" ON "recipes" USING btree ("recipe_name");