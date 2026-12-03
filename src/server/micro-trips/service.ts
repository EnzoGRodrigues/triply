import { repos } from "@/db";
import type {
  MicroTripPatch,
  MicroTripRecord,
  MicroTripRoute,
  NewMicroTripStop,
} from "@/db/types";
import { withDeadline } from "@/server/external/http";
import { searchPhotonPlaces } from "@/server/external/photon";
import { apiErrors } from "@/server/http/errors";
import type { MicroTripMode, PlaceResult, TripStatus } from "@/types/api";

import { optimizeRoute, searchPlaces as searchEnginePlaces, summarizeRoute, type EngineSummary } from "./engine";
import {
  DEFAULT_STOP_MINUTES,
  type MicroTripInputData,
  type MicroTripStopsData,
  type MicroTripUpdateData,
} from "./schemas";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const NOT_FOUND = "Micro viagem não encontrada.";
const MAX_COMMIT_ATTEMPTS = 3;

const ENGINE_DOWN =
  "O motor de roteiros não respondeu. Se ele estava parado, pode levar até 1 minuto para acordar: tente de novo em instantes.";

// O 502 pode vir do motor (parado/acordando) ou da Photon, que o motor consulta.
const PLACES_DOWN =
  "Não foi possível buscar lugares agora. Se o motor de roteiros estava parado, pode levar até 1 minuto para acordar: tente de novo em instantes.";

/** Id malformado nunca existe: responde 404 em vez de perguntar ao banco. */
function assertId(id: string): void {
  if (!UUID_RE.test(id)) throw apiErrors.notFound(NOT_FOUND);
}

/* ───────────────────────── percurso ───────────────────────── */

/** Paradas com os trechos (`legs[i]` = da parada i para a i+1) e o percurso total. */
function applySummary(
  stops: NewMicroTripStop[],
  summary: EngineSummary | null,
): { stops: NewMicroTripStop[]; route: MicroTripRoute | null } {
  const legsMatch = summary !== null && summary.legs.length === stops.length - 1;
  return {
    stops: stops.map((stop, index) => ({
      ...stop,
      legDistanceKm: legsMatch && index > 0 ? summary.legs[index - 1].distanceKm : null,
      legMinutes: legsMatch && index > 0 ? summary.legs[index - 1].minutes : null,
    })),
    route: legsMatch
      ? {
          distanceKm: summary.distanceKm,
          travelMinutes: summary.travelMinutes,
          visitMinutes: summary.visitMinutes,
          totalMinutes: summary.totalMinutes,
        }
      : null,
  };
}

const toEngineStop = (stop: NewMicroTripStop) => ({
  latitude: stop.latitude,
  longitude: stop.longitude,
  durationMinutes: stop.durationMinutes,
});

/**
 * Calcula o percurso no motor de roteiros. Com menos de 2 paradas não há percurso; com o
 * motor fora do ar, as paradas são salvas mesmo assim, sem trechos (`route: null`).
 */
async function withRoute(mode: MicroTripMode, stops: NewMicroTripStop[]) {
  if (stops.length < 2) return applySummary(stops, null);
  return applySummary(stops, await summarizeRoute(mode, stops.map(toEngineStop)));
}

/**
 * Grava paradas e percurso com controle otimista: o cálculo no motor pode levar segundos, e
 * uma edição feita nesse meio-tempo (outro PUT de paradas, troca de modo) não pode ser
 * sobrescrita por um resultado velho. Se a micro viagem mudou desde `base`, `build` roda de
 * novo sobre a versão atual.
 */
async function commitStops(
  userId: string,
  id: string,
  base: MicroTripRecord,
  build: (current: MicroTripRecord) => Promise<{ stops: NewMicroTripStop[]; route: MicroTripRoute | null }>,
): Promise<MicroTripRecord> {
  let current = base;
  for (let attempt = 0; attempt < MAX_COMMIT_ATTEMPTS; attempt++) {
    const { stops, route } = await build(current);
    const saved = await repos.microTrips.replaceStops(userId, id, stops, route, current.updatedAt);
    if (saved) return saved;
    current = await getMicroTrip(userId, id); // 404 se ela foi excluída; senão, mudou: refaz
  }
  throw apiErrors.validation(
    undefined,
    "A micro viagem foi alterada ao mesmo tempo em outra aba. Recarregue a página e tente de novo.",
  );
}

/** Paradas já salvas, no formato de gravação (mantém os ids). */
function storedStops(microTrip: MicroTripRecord): NewMicroTripStop[] {
  return microTrip.stops.map((stop) => ({
    id: stop.id,
    name: stop.name,
    address: stop.address,
    category: stop.category,
    latitude: stop.latitude,
    longitude: stop.longitude,
    durationMinutes: stop.durationMinutes,
    notes: stop.notes,
    legDistanceKm: stop.legDistanceKm,
    legMinutes: stop.legMinutes,
  }));
}

/* ───────────────────────── consultas ───────────────────────── */

export function listMicroTrips(userId: string, status?: TripStatus): Promise<MicroTripRecord[]> {
  return repos.microTrips.list(userId, status);
}

/** Busca uma micro viagem **do usuário**; de outro usuário também dá 404. */
export async function getMicroTrip(userId: string, id: string): Promise<MicroTripRecord> {
  assertId(id);
  const microTrip = await repos.microTrips.find(userId, id);
  if (!microTrip) throw apiErrors.notFound(NOT_FOUND);
  return microTrip;
}

/* ───────────────────────── escrita ───────────────────────── */

export function createMicroTrip(userId: string, input: MicroTripInputData): Promise<MicroTripRecord> {
  return repos.microTrips.create(userId, { ...input, status: "planejada" });
}

export async function updateMicroTrip(
  userId: string,
  id: string,
  input: MicroTripUpdateData,
): Promise<MicroTripRecord> {
  const existing = await getMicroTrip(userId, id);
  const { status, ...fields } = input;
  const patch: MicroTripPatch = { ...fields };

  // Concluir preenche `completedAt` (quem já era realizada mantém a data); voltar a
  // planejada limpa a conclusão e a avaliação.
  const nextStatus = status ?? existing.status;
  if (status === "realizada") {
    patch.status = "realizada";
    patch.completedAt = existing.completedAt ?? new Date();
  } else if (status === "planejada") {
    patch.status = "planejada";
    patch.completedAt = null;
    patch.rating = null;
  }

  if (nextStatus === "planejada" && fields.rating != null) {
    throw apiErrors.validation(
      { rating: "Só é possível avaliar micro viagens realizadas." },
      "Marque a micro viagem como realizada para avaliar.",
    );
  }

  const updated = await repos.microTrips.update(userId, id, patch);
  if (!updated) throw apiErrors.notFound(NOT_FOUND);

  // Mudou o modo: os tempos de cada trecho mudam junto (sobre as paradas mais recentes).
  if (fields.mode !== undefined && fields.mode !== existing.mode && updated.stops.length >= 2) {
    return commitStops(userId, id, updated, (current) => withRoute(current.mode, storedStops(current)));
  }
  return updated;
}

export async function deleteMicroTrip(userId: string, id: string): Promise<void> {
  assertId(id);
  if (!(await repos.microTrips.remove(userId, id))) throw apiErrors.notFound(NOT_FOUND);
}

/** Substitui as paradas (na ordem enviada) e recalcula o percurso. */
export async function saveMicroTripStops(
  userId: string,
  id: string,
  input: MicroTripStopsData,
): Promise<MicroTripRecord> {
  const existing = await getMicroTrip(userId, id);
  const stops: NewMicroTripStop[] = input.stops.map((stop) => ({
      name: stop.name,
      address: stop.address ?? null,
      category: stop.category ?? null,
      latitude: stop.latitude,
      longitude: stop.longitude,
      durationMinutes: stop.durationMinutes ?? DEFAULT_STOP_MINUTES,
      notes: stop.notes ?? null,
    legDistanceKm: null,
    legMinutes: null,
  }));

  // O modo vem da versão atual: se ele mudar durante o cálculo, o percurso é refeito.
  return commitStops(userId, id, existing, (current) => withRoute(current.mode, stops));
}

/** Reordena as paradas para o menor percurso (a primeira fica fixa, é o ponto de partida). */
export async function optimizeMicroTrip(userId: string, id: string): Promise<MicroTripRecord> {
  const existing = await getMicroTrip(userId, id);

  return commitStops(userId, id, existing, async (current) => {
    if (current.stops.length < 3) {
      throw apiErrors.validation(
        { stops: "Adicione ao menos 3 paradas para otimizar o roteiro." },
        "Adicione ao menos 3 paradas para otimizar o roteiro.",
      );
    }
    const stops = storedStops(current);
    const result = await optimizeRoute(current.mode, stops.map(toEngineStop));
    if (!result) throw apiErrors.external(ENGINE_DOWN);
    return applySummary(
      result.order.map((index) => stops[index]),
      result.summary,
    );
  });
}

/* ───────────────────────── lugares ───────────────────────── */

/** Quanto o motor tem para responder sozinho antes de a Photon direto entrar na disputa. */
const ENGINE_HEAD_START_MS = 4_000;

/**
 * Primeira lista com lugares entre as buscas. Lista vazia só vale se nenhuma achar nada
 * (as duas fontes têm caches diferentes); `null` se todas falharem.
 */
function firstResult<T>(promises: Promise<T[] | null>[]): Promise<T[] | null> {
  return new Promise((resolve) => {
    let pending = promises.length;
    let empty: T[] | null = null;
    const settle = (value: T[] | null) => {
      if (value !== null && value.length > 0) return resolve(value);
      if (value !== null) empty = value;
      if (--pending === 0) resolve(empty);
    };
    for (const promise of promises) promise.then(settle, () => settle(null));
  });
}

/**
 * Busca pelo motor de roteiros (Java). Se ele falhar (fora do ar, ou recusado pela Photon a
 * partir do Render) ou demorar mais que alguns segundos (acordando no Render), o Next consulta
 * a Photon direto, e vale o que chegar primeiro: a busca não fica presa a um caminho só.
 */
export async function searchPlaces(q: string, lat: number, lon: number): Promise<PlaceResult[]> {
  const engine = searchEnginePlaces(q, lat, lon);
  const results =
    (await withDeadline(engine, ENGINE_HEAD_START_MS)) ??
    (await firstResult([engine, searchPhotonPlaces(q, lat, lon)]));
  if (results === null) throw apiErrors.external(PLACES_DOWN);
  return results;
}
