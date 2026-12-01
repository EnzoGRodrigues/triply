"use client";

import { useId } from "react";
import { ArrowDown, ArrowUp, Route, Trash2 } from "lucide-react";
import { cn } from "@/lib/cn";
import { stopControlId, type DraftStop } from "@/lib/micro-trip-draft";
import { formatDistance, formatMinutes, MAX_STOP_MINUTES } from "@/lib/micro-trip-format";

interface MicroTripStopItemProps {
  stop: DraftStop;
  index: number;
  total: number;
  /** Mostra o trecho desde a parada anterior (só com a ordem salva no servidor). */
  showLeg: boolean;
  /** Requisição em andamento: bloqueia reordenar/remover. */
  disabled: boolean;
  onMove: (direction: -1 | 1) => void;
  onRemove: () => void;
  onDurationChange: (value: number | null) => void;
  onDurationBlur: () => void;
}

const iconButton =
  "grid size-9 place-items-center rounded-full text-text-muted transition-colors hover:bg-primary-faint hover:text-primary disabled:pointer-events-none disabled:opacity-35";

/** Uma parada do roteiro: número, nome, categoria/endereço, duração editável e ações. */
export function MicroTripStopItem({
  stop,
  index,
  total,
  showLeg,
  disabled,
  onMove,
  onRemove,
  onDurationChange,
  onDurationBlur,
}: MicroTripStopItemProps) {
  const durationId = useId();
  const n = index + 1;
  const hasLeg = showLeg && index > 0 && stop.legDistanceKm !== null && stop.legMinutes !== null;
  const detail = [stop.category, stop.address].filter(Boolean).join(" · ");

  return (
    <li className="relative">
      {index > 0 ? (
        <div className="flex items-center gap-3 py-1.5 pl-[15px]">
          {/* Conector vertical entre as paradas */}
          <span aria-hidden className="h-6 w-0.5 shrink-0 rounded-full bg-primary-soft" />
          {hasLeg ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-text-muted">
              <Route className="size-3.5 text-primary" aria-hidden />
              <span className="sr-only">Trecho desde a parada anterior:</span>
              {formatDistance(stop.legDistanceKm)} · {formatMinutes(stop.legMinutes)}
            </span>
          ) : null}
        </div>
      ) : null}

      <div className="flex gap-3 rounded-xl border border-line/60 bg-surface p-3 sm:p-3.5">
        <span
          aria-hidden
          className="grid size-8 shrink-0 place-items-center rounded-full bg-primary font-display text-sm font-medium text-white shadow-sm"
        >
          {n}
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <h3 className="break-anywhere font-medium leading-snug text-text">
                <span className="sr-only">Parada {n}: </span>
                {stop.name}
              </h3>
              {detail ? <p className="break-anywhere mt-0.5 text-xs text-text-muted">{detail}</p> : null}
            </div>
            <div className="-mr-1 -mt-1 flex shrink-0 items-center">
              <button
                type="button"
                id={stopControlId(stop.key, "up")}
                onClick={() => onMove(-1)}
                disabled={disabled || index === 0}
                aria-label={`Subir ${stop.name}`}
                title="Subir"
                className={iconButton}
              >
                <ArrowUp className="size-[18px]" aria-hidden />
              </button>
              <button
                type="button"
                id={stopControlId(stop.key, "down")}
                onClick={() => onMove(1)}
                disabled={disabled || index === total - 1}
                aria-label={`Descer ${stop.name}`}
                title="Descer"
                className={iconButton}
              >
                <ArrowDown className="size-[18px]" aria-hidden />
              </button>
              <button
                type="button"
                id={stopControlId(stop.key, "remove")}
                onClick={onRemove}
                disabled={disabled}
                aria-label={`Remover ${stop.name}`}
                title="Remover"
                className={cn(iconButton, "hover:bg-danger-soft hover:text-danger-text")}
              >
                <Trash2 className="size-[18px]" aria-hidden />
              </button>
            </div>
          </div>

          <div className="mt-2.5 flex items-center gap-2">
            <label htmlFor={durationId} className="text-xs text-text-muted">
              Tempo na parada
            </label>
            <input
              id={durationId}
              type="number"
              inputMode="numeric"
              min={0}
              max={MAX_STOP_MINUTES}
              step={5}
              value={stop.durationMinutes ?? ""}
              onChange={(e) => onDurationChange(e.target.value === "" ? null : Number(e.target.value))}
              onBlur={onDurationBlur}
              disabled={disabled}
              aria-describedby={`${durationId}-unit`}
              className="h-9 w-20 rounded-t-[4px] border-b border-field-line bg-field px-2.5 text-right text-sm tabular-nums text-text outline-none transition-colors focus:border-primary focus:shadow-[inset_0_-1px_0_var(--color-primary)] disabled:opacity-60"
            />
            <span id={`${durationId}-unit`} className="text-xs text-text-muted">
              min
            </span>
          </div>
        </div>
      </div>
    </li>
  );
}
