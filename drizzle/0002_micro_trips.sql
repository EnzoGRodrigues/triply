CREATE TYPE "public"."micro_trip_mode" AS ENUM('a_pe', 'bicicleta', 'transporte_publico', 'carro');--> statement-breakpoint
CREATE TABLE "micro_trip_stops" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"micro_trip_id" uuid NOT NULL,
	"position" smallint NOT NULL,
	"name" text NOT NULL,
	"address" text,
	"category" text,
	"latitude" double precision NOT NULL,
	"longitude" double precision NOT NULL,
	"duration_minutes" smallint DEFAULT 60 NOT NULL,
	"notes" text,
	"leg_distance_km" numeric(8, 2),
	"leg_minutes" integer,
	CONSTRAINT "micro_trip_stops_duration_check" CHECK ("micro_trip_stops"."duration_minutes" BETWEEN 0 AND 720)
);
--> statement-breakpoint
CREATE TABLE "micro_trips" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"status" "trip_status" DEFAULT 'planejada' NOT NULL,
	"title" text NOT NULL,
	"city" text NOT NULL,
	"region" text,
	"country" text,
	"country_code" varchar(2),
	"latitude" double precision NOT NULL,
	"longitude" double precision NOT NULL,
	"date" date,
	"mode" "micro_trip_mode" DEFAULT 'a_pe' NOT NULL,
	"notes" text,
	"completed_at" timestamp with time zone,
	"rating" smallint,
	"route_distance_km" numeric(8, 2),
	"route_travel_minutes" integer,
	"route_visit_minutes" integer,
	"route_total_minutes" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "micro_trips_rating_check" CHECK ("micro_trips"."rating" IS NULL OR "micro_trips"."rating" BETWEEN 1 AND 5)
);
--> statement-breakpoint
ALTER TABLE "micro_trip_stops" ADD CONSTRAINT "micro_trip_stops_micro_trip_id_micro_trips_id_fk" FOREIGN KEY ("micro_trip_id") REFERENCES "public"."micro_trips"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "micro_trips" ADD CONSTRAINT "micro_trips_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "micro_trip_stops_position_idx" ON "micro_trip_stops" USING btree ("micro_trip_id","position");--> statement-breakpoint
CREATE INDEX "micro_trips_user_id_status_idx" ON "micro_trips" USING btree ("user_id","status");