import { CalendarDays, CircleCheck, MapPin, NotebookPen, Pencil, Star, Trash2 } from "lucide-react";
import { formatDate, formatDateTime } from "@/lib/format";
import { microTripModeLabel, microTripPlace } from "@/lib/micro-trip-format";
import type { MicroTrip } from "@/types/api";
import { MicroTripModeIcon } from "./MicroTripModeIcon";
import { Button } from "./ui/Button";
import { Chip } from "./ui/Chip";
import { StarRating } from "./ui/StarRating";

interface MicroTripHeaderProps {
  microTrip: MicroTrip;
  onEdit: () => void;
  /** Planejada: marcar como realizada. Realizada: alterar a avaliação. */
  onRate: () => void;
  onDelete: () => void;
}

/** Cabeçalho do detalhe: título, cidade, data, modo, status e ações. */
export function MicroTripHeader({ microTrip, onEdit, onRate, onDelete }: MicroTripHeaderProps) {
  const done = microTrip.status === "realizada";

  return (
    <header className="rounded-2xl bg-surface p-5 shadow-card sm:p-6">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <span
            className={
              done
                ? "inline-flex items-center gap-1.5 rounded-full bg-success/10 px-3 py-1 text-xs font-medium text-success"
                : "inline-flex items-center gap-1.5 rounded-full bg-primary-faint px-3 py-1 text-xs font-medium text-primary"
            }
          >
            {done ? (
              <CircleCheck className="size-3.5" aria-hidden />
            ) : (
              <NotebookPen className="size-3.5" aria-hidden />
            )}
            {done ? "Realizada" : "Planejada"}
          </span>
          <h1 className="break-anywhere mt-2 text-balance font-display text-[1.75rem] font-normal leading-tight text-primary sm:text-3xl">
            {microTrip.title}
          </h1>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Chip icon={<MapPin aria-hidden />}>{microTripPlace(microTrip)}</Chip>
            <Chip icon={<CalendarDays aria-hidden />}>
              {microTrip.date ? formatDate(microTrip.date) : "Sem data"}
            </Chip>
            <Chip icon={<MicroTripModeIcon mode={microTrip.mode} />}>{microTripModeLabel(microTrip.mode)}</Chip>
          </div>
          {done ? (
            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1">
              <StarRating value={microTrip.rating} size={22} />
              {microTrip.completedAt ? (
                <span className="text-xs text-text-muted">Realizada em {formatDateTime(microTrip.completedAt)}</span>
              ) : null}
            </div>
          ) : null}
          {microTrip.notes ? (
            <p className="break-anywhere mt-3 max-w-2xl whitespace-pre-line text-sm leading-relaxed text-text-muted">
              {microTrip.notes}
            </p>
          ) : null}
        </div>

        <div className="flex flex-wrap gap-2 lg:shrink-0 lg:justify-end">
          <Button
            variant="secondary"
            size="sm"
            onClick={onEdit}
            icon={<Pencil className="size-4" aria-hidden />}
          >
            Editar dados
          </Button>
          <Button
            variant={done ? "outline" : "primary"}
            size="sm"
            onClick={onRate}
            icon={done ? <Star className="size-4" aria-hidden /> : <CircleCheck className="size-4" aria-hidden />}
          >
            {done ? "Alterar avaliação" : "Marcar como realizada"}
          </Button>
          <Button
            variant="danger-outline"
            size="sm"
            onClick={onDelete}
            icon={<Trash2 className="size-4" aria-hidden />}
          >
            Excluir
          </Button>
        </div>
      </div>
    </header>
  );
}
