import { randomUUID } from "node:crypto";

import type {
  MicroTripFields,
  MicroTripRecord,
  MicroTripRoute,
  MicroTripStopRecord,
  NewMicroTrip,
  NewMicroTripStop,
} from "../types";
import { roundNullable, roundTo } from "./numeric";

/* ───────────── modelo ───────────── */

/** Paradas na ordem recebida, arredondadas como as colunas `numeric(8,2)`. */
export function buildStops(stops: NewMicroTripStop[]): MicroTripStopRecord[] {
  return stops.map((stop, position) => ({
    ...structuredClone(stop),
    id: stop.id ?? randomUUID(),
    position,
    legDistanceKm: roundNullable(stop.legDistanceKm, 2),
  }));
}

export function buildRoute(route: MicroTripRoute | null): MicroTripRoute | null {
  return route ? { ...route, distanceKm: roundTo(route.distanceKm, 2) } : null;
}

/** Grava só o que veio definido (`undefined` = não mexe). */
export function applyMicroTripFields(target: MicroTripFields, fields: Partial<MicroTripFields>): void {
  if (fields.title !== undefined) target.title = fields.title;
  if (fields.city !== undefined) target.city = fields.city;
  if (fields.region !== undefined) target.region = fields.region;
  if (fields.country !== undefined) target.country = fields.country;
  if (fields.countryCode !== undefined) target.countryCode = fields.countryCode;
  if (fields.latitude !== undefined) target.latitude = fields.latitude;
  if (fields.longitude !== undefined) target.longitude = fields.longitude;
  if (fields.date !== undefined) target.date = fields.date;
  if (fields.mode !== undefined) target.mode = fields.mode;
  if (fields.notes !== undefined) target.notes = fields.notes;
  if (fields.rating !== undefined) target.rating = fields.rating;
}

export function createMicroTripRecord(userId: string, input: NewMicroTrip): MicroTripRecord {
  const now = new Date();
  const record: MicroTripRecord = {
    id: input.id ?? randomUUID(),
    userId,
    status: input.status ?? "planejada",
    title: input.title,
    city: input.city,
    region: null,
    country: null,
    countryCode: null,
    latitude: input.latitude,
    longitude: input.longitude,
    date: null,
    mode: "a_pe",
    notes: null,
    rating: null,
    completedAt: input.completedAt ?? null,
    route: buildRoute(input.route ?? null),
    stops: buildStops(input.stops ?? []),
    createdAt: input.createdAt ?? now,
    updatedAt: input.updatedAt ?? input.createdAt ?? now,
  };
  applyMicroTripFields(record, input);
  return record;
}

/**
 * Mesma ordem da consulta SQL do Postgres: planejadas primeiro; planejadas por data
 * crescente (sem data no fim); realizadas por conclusão decrescente.
 */
export function compareMicroTrips(a: MicroTripRecord, b: MicroTripRecord): number {
  const rank = (t: MicroTripRecord) => (t.status === "planejada" ? 0 : 1);
  if (rank(a) !== rank(b)) return rank(a) - rank(b);

  if (a.status === "planejada") {
    if (a.date !== b.date) {
      if (a.date === null) return 1;
      if (b.date === null) return -1;
      return a.date < b.date ? -1 : 1;
    }
  } else {
    const at = a.completedAt?.getTime() ?? -Infinity;
    const bt = b.completedAt?.getTime() ?? -Infinity;
    if (at !== bt) return bt - at;
  }
  return b.createdAt.getTime() - a.createdAt.getTime();
}
