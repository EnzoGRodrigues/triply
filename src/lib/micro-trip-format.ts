import type { MicroTrip, MicroTripMode } from "@/types/api";

/* ───────────────────────────── Modos de deslocamento ───────────────────────────── */

export const MICRO_TRIP_MODE_OPTIONS: ReadonlyArray<{ value: MicroTripMode; label: string }> = [
  { value: "a_pe", label: "A pé" },
  { value: "bicicleta", label: "Bicicleta" },
  { value: "transporte_publico", label: "Transporte público" },
  { value: "carro", label: "Carro" },
];

export function microTripModeLabel(value: MicroTripMode | null | undefined): string {
  return MICRO_TRIP_MODE_OPTIONS.find((o) => o.value === value)?.label ?? "—";
}

/* ───────────────────────────── Limites (contrato da API) ───────────────────────────── */

export const MAX_STOPS = 25;
export const DEFAULT_STOP_MINUTES = 60;
export const MAX_STOP_MINUTES = 720;

/* ───────────────────────────── Distância e tempo ───────────────────────────── */

const KM = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** 1.234 → "1,2 km" · 0.45 → "450 m" */
export function formatDistance(km: number | null | undefined): string {
  if (typeof km !== "number" || !Number.isFinite(km)) return "—";
  if (km < 1) return `${Math.max(10, Math.round((km * 1000) / 10) * 10)} m`;
  return `${KM.format(km)} km`;
}

/** 16 → "16 min" · 75 → "1 h 15 min" · 120 → "2 h" */
export function formatMinutes(minutes: number | null | undefined): string {
  if (typeof minutes !== "number" || !Number.isFinite(minutes)) return "—";
  const total = Math.max(0, Math.round(minutes));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

/** "São Paulo, Brasil" (sem repetir quando cidade = país). */
export function microTripPlace(trip: Pick<MicroTrip, "city" | "country">): string {
  return trip.country && trip.country !== trip.city ? `${trip.city}, ${trip.country}` : trip.city;
}

export function stopsCountLabel(count: number): string {
  if (count === 0) return "Sem paradas";
  return count === 1 ? "1 parada" : `${count} paradas`;
}
