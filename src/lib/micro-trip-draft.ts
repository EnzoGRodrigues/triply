import type { MicroTripStop, MicroTripStopInput, PlaceResult } from "@/types/api";
import { DEFAULT_STOP_MINUTES, MAX_STOP_MINUTES } from "./micro-trip-format";

/**
 * Parada em edição local (antes de "Salvar roteiro").
 * `key` é estável durante a edição (id do servidor ou gerado no cliente) — usado como `key` do React.
 */
export interface DraftStop {
  key: string;
  name: string;
  address: string | null;
  category: string | null;
  latitude: number;
  longitude: number;
  /** `null` enquanto o campo está vazio. */
  durationMinutes: number | null;
  notes: string | null;
  /** Trecho vindo do servidor; só vale enquanto a ordem salva não muda. */
  legDistanceKm: number | null;
  legMinutes: number | null;
}

let localCounter = 0;

export function draftFromStops(stops: MicroTripStop[]): DraftStop[] {
  return [...stops]
    .sort((a, b) => a.position - b.position)
    .map((s) => ({
      key: s.id,
      name: s.name,
      address: s.address,
      category: s.category,
      latitude: s.latitude,
      longitude: s.longitude,
      durationMinutes: s.durationMinutes,
      notes: s.notes,
      legDistanceKm: s.legDistanceKm,
      legMinutes: s.legMinutes,
    }));
}

export function draftFromPlace(place: PlaceResult): DraftStop {
  localCounter += 1;
  return {
    key: `novo-${place.id}-${localCounter}`,
    name: place.name,
    address: place.address,
    category: place.category,
    latitude: place.latitude,
    longitude: place.longitude,
    durationMinutes: DEFAULT_STOP_MINUTES,
    notes: null,
    legDistanceKm: null,
    legMinutes: null,
  };
}

export function clampMinutes(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(MAX_STOP_MINUTES, Math.max(0, Math.round(value)));
}

export function draftToInput(stops: DraftStop[]): MicroTripStopInput[] {
  return stops.map((s) => ({
    name: s.name,
    address: s.address,
    category: s.category,
    latitude: s.latitude,
    longitude: s.longitude,
    durationMinutes: clampMinutes(s.durationMinutes ?? 0),
    notes: s.notes,
  }));
}

/** Move o item de `from` para `to` (cópia nova do array). */
export function moveItem<T>(items: T[], from: number, to: number): T[] {
  if (to < 0 || to >= items.length || from === to) return items;
  const next = [...items];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

/** Ids dos botões de uma parada — usados para devolver o foco depois de mover/remover. */
export function stopControlId(key: string, control: "up" | "down" | "remove"): string {
  return `stop-${key}-${control}`;
}
