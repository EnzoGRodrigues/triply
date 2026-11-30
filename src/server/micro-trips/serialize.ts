import type { MicroTripRecord } from "@/db/types";
import type { MicroTrip } from "@/types/api";

/** Registro do banco → `MicroTrip` do contrato. */
export function serializeMicroTrip(row: MicroTripRecord): MicroTrip {
  return {
    id: row.id,
    status: row.status,
    title: row.title,
    city: row.city,
    region: row.region,
    country: row.country,
    countryCode: row.countryCode,
    latitude: row.latitude,
    longitude: row.longitude,
    date: row.date,
    mode: row.mode,
    notes: row.notes,
    rating: row.rating,
    completedAt: row.completedAt?.toISOString() ?? null,
    stops: row.stops.map((stop) => ({
      id: stop.id,
      position: stop.position,
      name: stop.name,
      address: stop.address,
      category: stop.category,
      latitude: stop.latitude,
      longitude: stop.longitude,
      durationMinutes: stop.durationMinutes,
      notes: stop.notes,
      legDistanceKm: stop.legDistanceKm,
      legMinutes: stop.legMinutes,
    })),
    route: row.route,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}
