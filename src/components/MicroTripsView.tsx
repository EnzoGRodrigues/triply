"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { Footprints, Plus } from "lucide-react";
import { listMicroTrips } from "@/lib/api-client";
import { useAsyncData } from "@/hooks/useAsyncData";
import type { TripStatus } from "@/types/api";
import { MicroTripCard } from "./MicroTripCard";
import { ButtonLink } from "./ui/ButtonLink";
import { EmptyState } from "./ui/EmptyState";
import { ErrorState } from "./ui/ErrorState";
import { PageHeader } from "./ui/PageHeader";
import { SegmentedControl } from "./ui/SegmentedControl";
import { Skeleton } from "./ui/Skeleton";

const GRID = "grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5";

const STATUS_OPTIONS: ReadonlyArray<{ value: TripStatus; label: string }> = [
  { value: "planejada", label: "Planejadas" },
  { value: "realizada", label: "Realizadas" },
];

/** Tela "Micro viagens": roteiros de um dia, filtrados por planejadas/realizadas. */
export function MicroTripsView() {
  const [status, setStatus] = useState<TripStatus>("planejada");
  const fetchMicroTrips = useCallback(
    (signal: AbortSignal) => listMicroTrips(status, signal).then((r) => r.microTrips),
    [status],
  );
  const { data: microTrips, error, loading, reload } = useAsyncData(fetchMicroTrips);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Micro viagens"
        subtitle="Roteiros de um dia dentro de uma cidade: escolha os lugares e veja no mapa a distância e o tempo do percurso."
        actions={
          <ButtonLink
            href="/micro-viagens/nova"
            icon={<Plus className="size-5" aria-hidden />}
            className="max-md:hidden"
          >
            Nova micro viagem
          </ButtonLink>
        }
      />

      <SegmentedControl
        label="Mostrar"
        value={status}
        onChange={setStatus}
        options={STATUS_OPTIONS}
        className="max-w-sm"
      />

      {loading ? (
        <div role="status" className={GRID}>
          <span className="sr-only">Carregando micro viagens…</span>
          {[0, 1, 2].map((i) => (
            <div key={i} className="space-y-3 rounded-card bg-surface p-5 shadow-card">
              <Skeleton className="h-6 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-4 w-1/3" />
              <div className="flex gap-2 pt-2">
                <Skeleton className="h-8 w-20 rounded-lg" />
                <Skeleton className="h-8 w-24 rounded-lg" />
              </div>
              <Skeleton className="mt-2 h-5 w-2/5" />
            </div>
          ))}
        </div>
      ) : error ? (
        <ErrorState message={error.message} onRetry={reload} />
      ) : microTrips && microTrips.length > 0 ? (
        <ul className={GRID}>
          {microTrips.map((microTrip, index) => (
            <li key={microTrip.id}>
              <MicroTripCard microTrip={microTrip} index={index} />
            </li>
          ))}
        </ul>
      ) : status === "planejada" ? (
        <EmptyState
          icon={<Footprints />}
          title="Nenhuma micro viagem planejada"
          description="Monte um roteiro de um dia: escolha a cidade, adicione os lugares que quer visitar e deixe o Triply calcular o percurso."
          action={
            <ButtonLink href="/micro-viagens/nova" icon={<Plus className="size-5" aria-hidden />}>
              Criar micro viagem
            </ButtonLink>
          }
        />
      ) : (
        <EmptyState
          icon={<Footprints />}
          title="Nenhuma micro viagem realizada"
          description="Quando concluir um roteiro, marque-o como realizado no detalhe da micro viagem para avaliá-lo."
          action={
            <ButtonLink href="/micro-viagens/nova" icon={<Plus className="size-5" aria-hidden />}>
              Criar micro viagem
            </ButtonLink>
          }
        />
      )}

      {/* Botão flutuante no celular (acima da barra inferior), como em “Planos”. */}
      <Link
        href="/micro-viagens/nova"
        aria-label="Nova micro viagem"
        className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] right-4 z-20 grid size-14 place-items-center rounded-full bg-primary text-white shadow-lg shadow-primary/40 transition-[transform,background-color] duration-150 hover:bg-primary-hover active:scale-95 md:hidden"
      >
        <Plus className="size-7" aria-hidden />
      </Link>
    </div>
  );
}
