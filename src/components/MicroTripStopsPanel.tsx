"use client";

import { CircleDot, MapPinPlus, Save, Undo2 } from "lucide-react";
import { cn } from "@/lib/cn";
import type { DraftStop } from "@/lib/micro-trip-draft";
import { MAX_STOPS } from "@/lib/micro-trip-format";
import type { PlaceResult } from "@/types/api";
import { MicroTripStopItem } from "./MicroTripStopItem";
import { PlaceSearch } from "./PlaceSearch";
import { Button } from "./ui/Button";

export type StopsBusy = null | "save" | "recalc";

interface MicroTripStopsPanelProps {
  stops: DraftStop[];
  /** Centro da cidade (busca de lugares). */
  latitude: number;
  longitude: number;
  dirty: boolean;
  busy: StopsBusy;
  onAdd: (place: PlaceResult) => void;
  onMove: (index: number, direction: -1 | 1) => void;
  onRemove: (index: number) => void;
  onDurationChange: (index: number, value: number | null) => void;
  onDurationBlur: (index: number) => void;
  onSave: () => void;
  onDiscard: () => void;
  /** Id do campo de busca (para devolver o foco ao remover a última parada). */
  searchId: string;
}

/** Painel "Roteiro": busca de lugares, lista de paradas editável e ações (salvar/descartar). */
export function MicroTripStopsPanel({
  stops,
  latitude,
  longitude,
  dirty,
  busy,
  onAdd,
  onMove,
  onRemove,
  onDurationChange,
  onDurationBlur,
  onSave,
  onDiscard,
  searchId,
}: MicroTripStopsPanelProps) {
  const locked = busy !== null;
  const full = stops.length >= MAX_STOPS;

  return (
    <section aria-labelledby="stops-title" className="rounded-2xl bg-surface p-5 shadow-card sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="stops-title" className="font-display text-xl font-medium text-text">
          Roteiro
        </h2>
        <span className="text-sm tabular-nums text-text-muted">
          {stops.length} de {MAX_STOPS} paradas
        </span>
      </div>

      <div className="mt-4">
        <PlaceSearch
          id={searchId}
          latitude={latitude}
          longitude={longitude}
          onAdd={onAdd}
          disabled={locked || full}
          hint={
            full
              ? `Limite de ${MAX_STOPS} paradas atingido. Remova uma para adicionar outra.`
              : "Lugares perto do centro da cidade. A parada entra no fim do roteiro (60 min)."
          }
        />
      </div>

      {stops.length === 0 ? (
        <div className="mt-5 flex flex-col items-center rounded-xl border border-dashed border-line bg-bg/50 px-5 py-8 text-center">
          <span className="mb-3 grid size-12 place-items-center rounded-full bg-primary-soft text-primary">
            <MapPinPlus className="size-6" aria-hidden />
          </span>
          <p className="font-medium text-text">Nenhuma parada ainda</p>
          <p className="mt-1 max-w-xs text-sm text-text-muted">
            Busque um lugar acima para começar. Com duas paradas o Triply calcula o percurso.
          </p>
        </div>
      ) : (
        <ol aria-label="Paradas em ordem de visita" className="mt-5">
          {stops.map((stop, index) => (
            <MicroTripStopItem
              key={stop.key}
              stop={stop}
              index={index}
              total={stops.length}
              showLeg={!dirty}
              disabled={locked}
              onMove={(direction) => onMove(index, direction)}
              onRemove={() => onRemove(index)}
              onDurationChange={(value) => onDurationChange(index, value)}
              onDurationBlur={() => onDurationBlur(index)}
            />
          ))}
        </ol>
      )}

      <div
        className={cn(
          "mt-5 rounded-xl",
          // Com alterações pendentes, a barra de ações acompanha a rolagem (acima da barra inferior no celular).
          dirty &&
            "sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-10 border border-line/60 bg-surface/95 p-3 shadow-lg backdrop-blur-md md:bottom-4",
        )}
      >
        {dirty ? (
          <p role="status" className="mb-3 flex items-center gap-2 text-sm font-medium text-[#6b4500]">
            <CircleDot className="size-4 shrink-0 text-[#6b4500]" aria-hidden />
            Alterações não salvas
          </p>
        ) : null}
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            onClick={onSave}
            disabled={!dirty || (locked && busy !== "save")}
            loading={busy === "save"}
            icon={<Save className="size-4" aria-hidden />}
          >
            Salvar roteiro
          </Button>
          {dirty ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={onDiscard}
              disabled={locked}
              icon={<Undo2 className="size-4" aria-hidden />}
            >
              Descartar
            </Button>
          ) : null}
        </div>
      </div>
    </section>
  );
}
