import { z } from "@/server/http/zod";
import type { MicroTripMode, PlaceResult } from "@/types/api";

/**
 * Cliente do motor de roteiros (serviço Java `triply-roteiros`, pasta `roteiros/`).
 * Ele calcula percursos, otimiza a ordem das paradas e busca lugares (Photon/OpenStreetMap).
 * É stateless: quem guarda as micro viagens é o Next. Nada aqui lança: o motor fora do ar
 * vira `null`, e quem chama decide se é erro (otimizar, buscar) ou só ausência (percurso).
 *
 * No Render (plano gratuito) o serviço "dorme" depois de ~15 min sem uso e leva perto de
 * 1 minuto para acordar — por isso os prazos longos no cálculo e o `wakeEngine`.
 */

const DEFAULT_URL = "http://localhost:8080";
const ROUTE_TIMEOUT_MS = 25_000;
const PLACES_TIMEOUT_MS = 12_000;
const WAKE_TIMEOUT_MS = 60_000;

function engineUrl(path: string): string {
  const base = (process.env.ROTEIROS_URL?.trim() || DEFAULT_URL).replace(/\/+$/, "");
  return `${base}${path}`;
}

export interface EngineStop {
  latitude: number;
  longitude: number;
  durationMinutes: number;
}

const summarySchema = z.object({
  legs: z.array(z.object({ distanceKm: z.number(), minutes: z.number().int() })),
  distanceKm: z.number(),
  travelMinutes: z.number().int(),
  visitMinutes: z.number().int(),
  totalMinutes: z.number().int(),
});

const optimizeSchema = z.object({
  order: z.array(z.number().int().min(0)),
  summary: summarySchema,
});

const placesSchema = z.object({
  results: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      address: z.string().nullable(),
      category: z.string().nullable(),
      latitude: z.number(),
      longitude: z.number(),
    }),
  ),
});

export type EngineSummary = z.infer<typeof summarySchema>;
export type EngineOptimization = z.infer<typeof optimizeSchema>;

async function call<T>(
  path: string,
  schema: z.ZodType<T>,
  { body, timeoutMs }: { body?: unknown; timeoutMs: number },
): Promise<T | null> {
  try {
    const response = await fetch(engineUrl(path), {
      method: body === undefined ? "GET" : "POST",
      headers: { Accept: "application/json", ...(body !== undefined && { "Content-Type": "application/json" }) },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
    });
    if (!response.ok) {
      console.warn(`[roteiros] HTTP ${response.status} em ${path}`);
      return null;
    }
    const parsed = schema.safeParse(await response.json());
    if (!parsed.success) {
      console.warn(`[roteiros] resposta fora do formato em ${path}`);
      return null;
    }
    return parsed.data;
  } catch (error) {
    const reason = error instanceof Error && error.name === "TimeoutError" ? "timeout" : String(error);
    console.warn(`[roteiros] falha em ${path}: ${reason}`);
    return null;
  }
}

/** Distâncias e tempos do percurso na ordem informada (precisa de ao menos 2 paradas). */
export function summarizeRoute(mode: MicroTripMode, stops: EngineStop[]): Promise<EngineSummary | null> {
  return call("/v1/route/summary", summarySchema, { body: { mode, stops }, timeoutMs: ROUTE_TIMEOUT_MS });
}

/** Melhor ordem das paradas (a primeira fica fixa) e o percurso nessa ordem. */
export async function optimizeRoute(
  mode: MicroTripMode,
  stops: EngineStop[],
): Promise<EngineOptimization | null> {
  const result = await call("/v1/route/optimize", optimizeSchema, {
    body: { mode, stops },
    timeoutMs: ROUTE_TIMEOUT_MS,
  });
  // A ordem precisa ser uma permutação das paradas enviadas; qualquer outra coisa é descartada.
  const valid =
    result !== null &&
    result.order.length === stops.length &&
    new Set(result.order).size === stops.length &&
    result.order.every((index) => index < stops.length);
  return valid ? result : null;
}

/** Lugares perto de um ponto (centro da cidade). */
export async function searchPlaces(q: string, lat: number, lon: number): Promise<PlaceResult[] | null> {
  const params = new URLSearchParams({ q, lat: String(lat), lon: String(lon), limit: "8" });
  const result = await call(`/v1/places?${params}`, placesSchema, { timeoutMs: PLACES_TIMEOUT_MS });
  return result?.results ?? null;
}

/** Acorda o serviço no Render (chamado depois da resposta, com `after`); o resultado não importa. */
export async function wakeEngine(): Promise<void> {
  await call("/health", z.object({ status: z.string() }), { timeoutMs: WAKE_TIMEOUT_MS });
}
