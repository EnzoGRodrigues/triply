import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";

import type { MicroTripsRepository } from "../repositories";
import type {
  MicroTripFields,
  MicroTripRecord,
  MicroTripRoute,
  MicroTripStopRecord,
  NewMicroTrip,
  NewMicroTripStop,
} from "../types";
import { getPostgres, type Database } from "./connection";
import {
  microTrips,
  microTripStops,
  type MicroTripRow,
  type MicroTripStopRow,
  type NewMicroTripRow,
  type NewMicroTripStopRow,
} from "./schema";

/** NUMERIC chega do driver como string; o registro quer `number`. */
const num = (value: string | null): number | null => (value === null ? null : Number(value));
const text = (value: number | null): string | null => (value === null ? null : String(value));

/** Transação ou conexão: as consultas abaixo servem para as duas. */
type Executor = Pick<Database, "select" | "insert" | "update" | "delete">;

/* ───────────── linhas → registro ───────────── */

function toStop(row: MicroTripStopRow): MicroTripStopRecord {
  return {
    id: row.id,
    position: row.position,
    name: row.name,
    address: row.address,
    category: row.category,
    latitude: row.latitude,
    longitude: row.longitude,
    durationMinutes: row.durationMinutes,
    notes: row.notes,
    legDistanceKm: num(row.legDistanceKm),
    legMinutes: row.legMinutes,
  };
}

function toRoute(row: MicroTripRow): MicroTripRoute | null {
  if (
    row.routeDistanceKm === null ||
    row.routeTravelMinutes === null ||
    row.routeVisitMinutes === null ||
    row.routeTotalMinutes === null
  ) {
    return null;
  }
  return {
    distanceKm: Number(row.routeDistanceKm),
    travelMinutes: row.routeTravelMinutes,
    visitMinutes: row.routeVisitMinutes,
    totalMinutes: row.routeTotalMinutes,
  };
}

function toRecord(row: MicroTripRow, stops: MicroTripStopRow[]): MicroTripRecord {
  return {
    id: row.id,
    userId: row.userId,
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
    completedAt: row.completedAt,
    route: toRoute(row),
    stops: stops.map(toStop),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

/** Busca as paradas das micro viagens informadas, já agrupadas e em ordem. */
async function stopsByTrip(db: Executor, ids: string[]): Promise<Map<string, MicroTripStopRow[]>> {
  const grouped = new Map<string, MicroTripStopRow[]>(ids.map((id) => [id, []]));
  if (ids.length === 0) return grouped;

  const rows = await db
    .select()
    .from(microTripStops)
    .where(inArray(microTripStops.microTripId, ids))
    .orderBy(asc(microTripStops.microTripId), asc(microTripStops.position));
  for (const row of rows) grouped.get(row.microTripId)?.push(row);
  return grouped;
}

async function withStops(db: Executor, row: MicroTripRow): Promise<MicroTripRecord> {
  const stops = await stopsByTrip(db, [row.id]);
  return toRecord(row, stops.get(row.id) ?? []);
}

/* ───────────── registro → colunas ───────────── */

/** Só o que veio definido (`undefined` = não mexe). */
function fieldsToValues(fields: Partial<MicroTripFields>): Partial<NewMicroTripRow> {
  const values: Partial<NewMicroTripRow> = {};
  if (fields.title !== undefined) values.title = fields.title;
  if (fields.city !== undefined) values.city = fields.city;
  if (fields.region !== undefined) values.region = fields.region;
  if (fields.country !== undefined) values.country = fields.country;
  if (fields.countryCode !== undefined) values.countryCode = fields.countryCode;
  if (fields.latitude !== undefined) values.latitude = fields.latitude;
  if (fields.longitude !== undefined) values.longitude = fields.longitude;
  if (fields.date !== undefined) values.date = fields.date;
  if (fields.mode !== undefined) values.mode = fields.mode;
  if (fields.notes !== undefined) values.notes = fields.notes;
  if (fields.rating !== undefined) values.rating = fields.rating;
  return values;
}

function routeToValues(route: MicroTripRoute | null): Partial<NewMicroTripRow> {
  return {
    routeDistanceKm: route ? text(route.distanceKm) : null,
    routeTravelMinutes: route?.travelMinutes ?? null,
    routeVisitMinutes: route?.visitMinutes ?? null,
    routeTotalMinutes: route?.totalMinutes ?? null,
  };
}

/** Valores de INSERT das paradas de uma micro viagem, na ordem (também usado pelo seed). */
export function microTripStopInsertValues(microTripId: string, stops: NewMicroTripStop[]): NewMicroTripStopRow[] {
  return stops.map((stop, position) => ({
    ...(stop.id && { id: stop.id }),
    microTripId,
    position,
    name: stop.name,
    address: stop.address,
    category: stop.category,
    latitude: stop.latitude,
    longitude: stop.longitude,
    durationMinutes: stop.durationMinutes,
    notes: stop.notes,
    legDistanceKm: text(stop.legDistanceKm),
    legMinutes: stop.legMinutes,
  }));
}

/** Valores de INSERT de uma micro viagem (também usado pelo seed). */
export function microTripInsertValues(userId: string, microTrip: NewMicroTrip): NewMicroTripRow {
  return {
    ...fieldsToValues(microTrip),
    ...(microTrip.route !== undefined && routeToValues(microTrip.route)),
    ...(microTrip.id && { id: microTrip.id }),
    ...(microTrip.completedAt !== undefined && { completedAt: microTrip.completedAt }),
    ...(microTrip.createdAt && { createdAt: microTrip.createdAt }),
    ...(microTrip.updatedAt && { updatedAt: microTrip.updatedAt }),
    title: microTrip.title,
    city: microTrip.city,
    latitude: microTrip.latitude,
    longitude: microTrip.longitude,
    userId,
    status: microTrip.status ?? "planejada",
  };
}

/* ───────────── repositório ───────────── */

export const postgresMicroTrips: MicroTripsRepository = {
  async list(userId, status) {
    const { db } = getPostgres();
    const rows = await db
      .select()
      .from(microTrips)
      .where(
        status
          ? and(eq(microTrips.userId, userId), eq(microTrips.status, status))
          : eq(microTrips.userId, userId),
      )
      .orderBy(
        asc(sql`case when ${microTrips.status} = 'planejada' then 0 else 1 end`),
        sql`case when ${microTrips.status} = 'planejada' then ${microTrips.date} end asc nulls last`,
        sql`${microTrips.completedAt} desc nulls last`,
        desc(microTrips.createdAt),
      );
    const stops = await stopsByTrip(db, rows.map((row) => row.id));
    return rows.map((row) => toRecord(row, stops.get(row.id) ?? []));
  },

  async find(userId, id) {
    const { db } = getPostgres();
    const [row] = await db
      .select()
      .from(microTrips)
      .where(and(eq(microTrips.id, id), eq(microTrips.userId, userId)))
      .limit(1);
    return row ? withStops(db, row) : null;
  },

  async create(userId, microTrip) {
    return getPostgres().db.transaction(async (tx) => {
      const [row] = await tx.insert(microTrips).values(microTripInsertValues(userId, microTrip)).returning();
      if (microTrip.stops && microTrip.stops.length > 0) {
        await tx.insert(microTripStops).values(microTripStopInsertValues(row.id, microTrip.stops));
      }
      return withStops(tx, row);
    });
  },

  async update(userId, id, patch) {
    const { db } = getPostgres();
    const { status, completedAt, ...fields } = patch;
    const [row] = await db
      .update(microTrips)
      .set({
        ...fieldsToValues(fields),
        ...(status !== undefined && { status }),
        ...(completedAt !== undefined && { completedAt }),
        updatedAt: new Date(),
      })
      .where(and(eq(microTrips.id, id), eq(microTrips.userId, userId)))
      .returning();
    return row ? withStops(db, row) : null;
  },

  async replaceStops(userId, id, stops, route, expectedUpdatedAt) {
    return getPostgres().db.transaction(async (tx) => {
      const [row] = await tx
        .update(microTrips)
        .set({ ...routeToValues(route), updatedAt: new Date() })
        .where(
          and(
            eq(microTrips.id, id),
            eq(microTrips.userId, userId),
            // O JS lê só milissegundos; o `defaultNow()` do Postgres grava microssegundos.
            expectedUpdatedAt
              ? sql`date_trunc('milliseconds', ${microTrips.updatedAt}) = ${expectedUpdatedAt.toISOString()}::timestamptz`
              : undefined,
          ),
        )
        .returning();
      if (!row) return null;

      await tx.delete(microTripStops).where(eq(microTripStops.microTripId, id));
      if (stops.length > 0) await tx.insert(microTripStops).values(microTripStopInsertValues(id, stops));
      return withStops(tx, row);
    });
  },

  async remove(userId, id) {
    const deleted = await getPostgres()
      .db.delete(microTrips)
      .where(and(eq(microTrips.id, id), eq(microTrips.userId, userId)))
      .returning({ id: microTrips.id });
    return deleted.length > 0;
  },
};
