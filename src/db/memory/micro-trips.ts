import type { MicroTripsRepository } from "../repositories";
import type { MicroTripRecord } from "../types";
import {
  applyMicroTripFields,
  buildRoute,
  buildStops,
  compareMicroTrips,
  createMicroTripRecord,
} from "./micro-trip-model";
import { getStore } from "./store";

/** Micro viagem do usuário (de outro usuário = não existe). */
function owned(userId: string, id: string): MicroTripRecord | undefined {
  const record = getStore().microTrips.get(id);
  return record && record.userId === userId ? record : undefined;
}

/* ───────────── repositório ───────────── */

export const memoryMicroTrips: MicroTripsRepository = {
  async list(userId, status) {
    // `order` = ordem de inserção, para desempatar como o Postgres (o mais novo primeiro).
    const entries: Array<{ record: MicroTripRecord; order: number }> = [];
    let order = 0;
    for (const record of getStore().microTrips.values()) {
      if (record.userId === userId && (!status || record.status === status)) {
        entries.push({ record, order: order++ });
      }
    }
    return entries
      .sort((a, b) => compareMicroTrips(a.record, b.record) || b.order - a.order)
      .map(({ record }) => structuredClone(record));
  },

  async find(userId, id) {
    const record = owned(userId, id);
    return record ? structuredClone(record) : null;
  },

  async create(userId, microTrip) {
    // Copia na escrita: quem chamou não mantém referência ao que ficou guardado.
    const record = createMicroTripRecord(userId, structuredClone(microTrip));
    getStore().microTrips.set(record.id, record);
    return structuredClone(record);
  },

  async update(userId, id, patch) {
    const record = owned(userId, id);
    if (!record) return null;
    const { status, completedAt, ...fields } = structuredClone(patch);
    applyMicroTripFields(record, fields);
    if (status !== undefined) record.status = status;
    if (completedAt !== undefined) record.completedAt = completedAt;
    record.updatedAt = new Date();
    return structuredClone(record);
  },

  async replaceStops(userId, id, stops, route, expectedUpdatedAt) {
    const record = owned(userId, id);
    if (!record) return null;
    if (expectedUpdatedAt && record.updatedAt.getTime() !== expectedUpdatedAt.getTime()) return null;
    record.stops = buildStops(stops);
    record.route = buildRoute(route);
    record.updatedAt = new Date();
    return structuredClone(record);
  },

  async remove(userId, id) {
    return owned(userId, id) ? getStore().microTrips.delete(id) : false;
  },
};
