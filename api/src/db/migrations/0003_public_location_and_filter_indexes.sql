ALTER TABLE "sightings" ADD COLUMN "public_location" geography(Point, 4326);--> statement-breakpoint
-- existing rows: sensitive species get snapped to the ~3 km grid, everything else keeps its exact spot
UPDATE "sightings" s
SET "public_location" = CASE
  WHEN sp."is_sensitive" THEN ST_SnapToGrid(s."location"::geometry, 0.03)::geography
  ELSE s."location"
END
FROM "sightings" s2
LEFT JOIN "species" sp ON sp."id" = s2."species_id"
WHERE s2."id" = s."id";--> statement-breakpoint
ALTER TABLE "sightings" ALTER COLUMN "public_location" SET NOT NULL;--> statement-breakpoint
CREATE INDEX "sightings_public_location_idx" ON "sightings" USING gist ("public_location");--> statement-breakpoint
CREATE INDEX "sightings_observed_at_idx" ON "sightings" USING btree ("observed_at");--> statement-breakpoint
CREATE INDEX "sightings_species_id_idx" ON "sightings" USING btree ("species_id");
