CREATE TABLE "ml_suggestions" (
	"sighting_id" uuid NOT NULL,
	"rank" integer NOT NULL,
	"species_id" integer NOT NULL,
	"confidence" real NOT NULL,
	"model" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ml_suggestions_sighting_id_rank_pk" PRIMARY KEY("sighting_id","rank")
);
--> statement-breakpoint
ALTER TABLE "ml_suggestions" ADD CONSTRAINT "ml_suggestions_sighting_id_sightings_id_fk" FOREIGN KEY ("sighting_id") REFERENCES "public"."sightings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ml_suggestions" ADD CONSTRAINT "ml_suggestions_species_id_species_id_fk" FOREIGN KEY ("species_id") REFERENCES "public"."species"("id") ON DELETE no action ON UPDATE no action;