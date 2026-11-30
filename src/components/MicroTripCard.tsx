import Link from "next/link";
import { CalendarDays, ChevronRight, Clock, MapPin, Route } from "lucide-react";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/format";
import {
  formatDistance,
  formatMinutes,
  microTripModeLabel,
  microTripPlace,
  stopsCountLabel,
} from "@/lib/micro-trip-format";
import type { MicroTrip } from "@/types/api";
import { MicroTripModeIcon } from "./MicroTripModeIcon";
import { Chip } from "./ui/Chip";
import { StarRating } from "./ui/StarRating";

interface MicroTripCardProps {
  microTrip: MicroTrip;
  /** Posição na lista — escalona a animação de entrada. */
  index?: number;
}

/** Cartão de micro viagem: título, cidade, data, modo, paradas e resumo do percurso. */
export function MicroTripCard({ microTrip, index = 0 }: MicroTripCardProps) {
  const { route } = microTrip;
  const done = microTrip.status === "realizada";

  return (
    <Link
      href={`/micro-viagens/${microTrip.id}`}
      style={{ animationDelay: `${Math.min(index, 8) * 55}ms` }}
      className={cn(
        "group flex h-full animate-rise flex-col rounded-card bg-surface p-5 shadow-card",
        "transition-[transform,box-shadow] duration-300 hover:-translate-y-0.5 hover:shadow-card-hover focus-visible:outline-offset-4",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <h2 className="break-anywhere min-w-0 font-display text-xl font-medium leading-snug text-text">
          {microTrip.title}
        </h2>
        <ChevronRight
          className="mt-1 size-5 shrink-0 text-text-muted transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-primary"
          aria-hidden
        />
      </div>

      <p className="mt-1.5 flex min-w-0 items-center gap-1.5 text-sm text-text-muted">
        <MapPin className="size-4 shrink-0" aria-hidden />
        <span className="truncate">{microTripPlace(microTrip)}</span>
      </p>
      <p className="mt-1 flex items-center gap-1.5 text-sm text-text-muted">
        <CalendarDays className="size-4 shrink-0" aria-hidden />
        {microTrip.date ? formatDate(microTrip.date) : "Sem data definida"}
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Chip icon={<MicroTripModeIcon mode={microTrip.mode} />}>{microTripModeLabel(microTrip.mode)}</Chip>
        <Chip icon={<MapPin aria-hidden />}>{stopsCountLabel(microTrip.stops.length)}</Chip>
        {done ? <StarRating value={microTrip.rating} size={18} className="ml-auto" /> : null}
      </div>

      <div className="mt-auto pt-4">
        {route ? (
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line/50 pt-3 text-sm font-medium text-text">
            <span className="inline-flex items-center gap-1.5">
              <Route className="size-4 text-primary" aria-hidden />
              <span className="sr-only">Distância total:</span>
              {formatDistance(route.distanceKm)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="size-4 text-primary" aria-hidden />
              <span className="sr-only">Tempo total:</span>
              {formatMinutes(route.totalMinutes)}
            </span>
          </p>
        ) : (
          <p className="border-t border-line/50 pt-3 text-sm text-text-muted">
            {microTrip.stops.length < 2 ? "Adicione paradas para montar o percurso." : "Percurso ainda não calculado."}
          </p>
        )}
      </div>
    </Link>
  );
}
