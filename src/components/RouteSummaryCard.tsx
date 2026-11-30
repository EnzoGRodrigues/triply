import { Clock, Hourglass, Info, MapPin, RefreshCw, Route, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/cn";
import { formatDistance, formatMinutes } from "@/lib/micro-trip-format";
import type { RouteSummary } from "@/types/api";
import { Button } from "./ui/Button";

interface RouteSummaryCardProps {
  /** Percurso salvo no servidor. */
  route: RouteSummary | null;
  /** Nº de paradas salvas. */
  savedStops: number;
  /** Nº de paradas na lista agora (com as alterações locais). */
  currentStops: number;
  /** Há alterações locais ainda não salvas. */
  dirty: boolean;
  /** Reenvia as paradas salvas para recalcular o percurso. */
  onRecalculate: () => void;
  recalculating: boolean;
  /** Outra requisição em andamento. */
  disabled: boolean;
  className?: string;
}

const NOTE = "Estimativa em linha reta com fator de desvio urbano.";

/** Resumo do percurso: distância, tempo em deslocamento, tempo nas paradas e total. */
export function RouteSummaryCard({
  route,
  savedStops,
  currentStops,
  dirty,
  onRecalculate,
  recalculating,
  disabled,
  className,
}: RouteSummaryCardProps) {
  if (route) {
    const items = [
      { icon: Route, label: "Distância total", value: formatDistance(route.distanceKm) },
      { icon: Clock, label: "Em deslocamento", value: formatMinutes(route.travelMinutes) },
      { icon: MapPin, label: "Nas paradas", value: formatMinutes(route.visitMinutes) },
      { icon: Hourglass, label: "Tempo total", value: formatMinutes(route.totalMinutes) },
    ];
    return (
      <section aria-labelledby="route-summary-title" className={className}>
        <div
          className={cn(
            "overflow-hidden rounded-2xl bg-primary text-white shadow-lg shadow-primary/25 transition-opacity",
            dirty && "opacity-70",
          )}
        >
          <h2 id="route-summary-title" className="px-5 pt-4 font-display text-base font-medium text-white/90">
            Resumo do percurso
          </h2>
          <dl className="grid grid-cols-2">
            {items.map(({ icon: Icon, label, value }, i) => (
              <div
                key={label}
                className={cn(
                  "flex min-w-0 flex-col gap-1 px-5 py-3.5",
                  i % 2 === 0 && "border-r border-white/20",
                  i < 2 && "border-b border-white/20",
                )}
              >
                <dt className="flex items-center gap-1.5 text-xs text-white/85">
                  <Icon className="size-4 shrink-0" aria-hidden />
                  {label}
                </dt>
                <dd className="font-display text-xl font-medium leading-tight tabular-nums sm:text-2xl">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
        <p className="mt-2 flex items-start gap-1.5 text-xs text-text-muted">
          <Info className="mt-px size-3.5 shrink-0" aria-hidden />
          {dirty ? `Valores do roteiro salvo — salve para recalcular. ${NOTE}` : NOTE}
        </p>
      </section>
    );
  }

  const unavailable = savedStops >= 2 && !dirty;

  return (
    <section
      aria-labelledby="route-summary-title"
      className={cn(
        "rounded-2xl p-5",
        unavailable ? "border border-danger/25 bg-danger-soft/60" : "border border-dashed border-line bg-surface/60",
        className,
      )}
    >
      <h2 id="route-summary-title" className="font-display text-base font-medium text-text">
        Resumo do percurso
      </h2>
      {unavailable ? (
        <div role="alert" className="mt-2">
          <p className="flex items-start gap-2 text-sm text-text">
            <TriangleAlert className="mt-0.5 size-4 shrink-0 text-danger" aria-hidden />
            Não foi possível calcular o percurso agora.
          </p>
          <Button
            variant="outline"
            size="sm"
            className="mt-3"
            onClick={onRecalculate}
            loading={recalculating}
            disabled={disabled}
            icon={<RefreshCw className="size-4" aria-hidden />}
          >
            Recalcular
          </Button>
        </div>
      ) : (
        <p className="mt-1.5 text-sm text-text-muted">
          {currentStops < 2
            ? "Adicione ao menos duas paradas para calcular distâncias e tempos."
            : "Salve o roteiro para calcular distâncias e tempos."}
        </p>
      )}
    </section>
  );
}
