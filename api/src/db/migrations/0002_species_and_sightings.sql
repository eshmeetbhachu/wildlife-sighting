CREATE TYPE "public"."location_source" AS ENUM('exif', 'manual');--> statement-breakpoint
CREATE TYPE "public"."sighting_status" AS ENUM('needs_id', 'verified');--> statement-breakpoint
CREATE TYPE "public"."species_group" AS ENUM('bird', 'mammal', 'reptile', 'amphibian', 'insect', 'other');--> statement-breakpoint
CREATE TABLE "sightings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"species_id" integer,
	"status" "sighting_status" DEFAULT 'needs_id' NOT NULL,
	"photo_public_id" text NOT NULL,
	"photo_url" text NOT NULL,
	"photo_width" integer NOT NULL,
	"photo_height" integer NOT NULL,
	"location" geography(Point, 4326) NOT NULL,
	"location_source" "location_source" NOT NULL,
	"observed_at" timestamp with time zone NOT NULL,
	"note" text,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sightings_photo_public_id_unique" UNIQUE("photo_public_id")
);
--> statement-breakpoint
CREATE TABLE "species" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "species_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"common_name" text NOT NULL,
	"scientific_name" text NOT NULL,
	"group" "species_group" NOT NULL,
	"is_sensitive" boolean DEFAULT false NOT NULL,
	CONSTRAINT "species_scientific_name_unique" UNIQUE("scientific_name")
);
--> statement-breakpoint
ALTER TABLE "sightings" ADD CONSTRAINT "sightings_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sightings" ADD CONSTRAINT "sightings_species_id_species_id_fk" FOREIGN KEY ("species_id") REFERENCES "public"."species"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "sightings_location_idx" ON "sightings" USING gist ("location");--> statement-breakpoint
CREATE INDEX "sightings_created_at_idx" ON "sightings" USING btree ("created_at" DESC NULLS LAST,"id" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "sightings_user_id_idx" ON "sightings" USING btree ("user_id");