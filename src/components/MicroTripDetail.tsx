"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ApiClientError,
  deleteMicroTrip,
  getErrorMessage,
  getMicroTrip,
  optimizeMicroTrip,
  saveMicroTripStops,
  updateMicroTrip,
} from "@/lib/api-client";
import {
  clampMinutes,
  draftFromPlace,
  draftFromStops,
  draftToInput,
  moveItem,
  stopControlId,
  type DraftStop,
} from "@/lib/micro-trip-draft";
import { formatDistance } from "@/lib/micro-trip-format";
import { useAsyncData } from "@/hooks/useAsyncData";
import type { MicroTrip, MicroTripUpdateInput, PlaceResult } from "@/types/api";
import { EditMicroTripDialog } from "./EditMicroTripDialog";
import { MicroTripHeader } from "./MicroTripHeader";
import { MicroTripStopsPanel, type StopsBusy } from "./MicroTripStopsPanel";
import { RateMicroTripDialog } from "./RateMicroTripDialog";
import { RouteSummaryCard } from "./RouteSummaryCard";
import { BackLink } from "./ui/BackLink";
import { ConfirmDialog } from "./ui/ConfirmDialog";
import { ErrorState } from "./ui/ErrorState";
import { Skeleton } from "./ui/Skeleton";

const MAP_HEIGHT = "h-80 lg:h-[420px]";

// Leaflet mexe em `window` ao ser importado: o mapa só existe no navegador.
const MicroTripMap = dynamic(() => import("./MicroTripMap").then((m) => m.MicroTripMap), {
  ssr: false,
  loading: () => (
    <div role="status" className={MAP_HEIGHT}>
      <span className="sr-only">Carregando mapa…</span>
      <Skeleton className="size-full rounded-card" />
    </div>
  ),
});

type DialogKind = null | "edit" | "rate" | "delete";

const SEARCH_ID = "micro-place-search";

function sameStops(a: DraftStop[], b: DraftStop[]): boolean {
  return JSON.stringify(draftToInput(a)) === JSON.stringify(draftToInput(b));
}

/** Tela de detalhe/edição de uma micro viagem: mapa, paradas, percurso e ações. */
export function MicroTripDetail({ id }: { id: string }) {
  const router = useRouter();
  const fetchMicroTrip = useCallback(
    (signal: AbortSignal) => getMicroTrip(id, signal).then((r) => r.microTrip),
    [id],
  );
  const { data: trip, error, loading, reload, mutate } = useAsyncData(fetchMicroTrip);

  /** Paradas editadas localmente; `null` = sem edição (usa as salvas). */
  const [draft, setDraft] = useState<DraftStop[] | null>(null);
  const [busy, setBusy] = useState<StopsBusy>(null);
  const [dialog, setDialog] = useState<DialogKind>(null);
  const [announcement, setAnnouncement] = useState("");

  const savedStops = useMemo(() => (trip ? draftFromStops(trip.stops) : []), [trip]);
  const stops = draft ?? savedStops;
  const dirty = useMemo(() => draft !== null && !sameStops(draft, savedStops), [draft, savedStops]);
  const mapStops = useMemo(
    () => stops.map(({ key, name, latitude, longitude }) => ({ key, name, latitude, longitude })),
    [stops],
  );

  // Avisa antes de fechar/recarregar a aba com alterações não salvas.
  useEffect(() => {
    if (!dirty) return;
    const handler = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  function edit(updater: (current: DraftStop[]) => DraftStop[]) {
    setDraft((prev) => updater(prev ?? savedStops));
  }

  function applyServer(microTrip: MicroTrip) {
    mutate(() => microTrip);
    setDraft(null);
  }

  function focusLater(elementId: string) {
    requestAnimationFrame(() => document.getElementById(elementId)?.focus());
  }

  /* ───────── Edição local das paradas ───────── */

  function handleAdd(place: PlaceResult) {
    edit((current) => [...current, draftFromPlace(place)]);
    setAnnouncement(`${place.name} adicionada como parada ${stops.length + 1}.`);
  }

  function handleMove(index: number, direction: -1 | 1) {
    const stop = stops[index];
    const to = index + direction;
    if (!stop || to < 0 || to >= stops.length) return;
    edit((current) => moveItem(current, index, to));
    setAnnouncement(`${stop.name} movida para a posição ${to + 1} de ${stops.length}.`);
    // Mantém o foco no mesmo botão; nas pontas da lista ele fica desabilitado, então usa o outro.
    const control = to === 0 ? "down" : to === stops.length - 1 ? "up" : direction < 0 ? "up" : "down";
    focusLater(stopControlId(stop.key, control));
  }

  function handleRemove(index: number) {
    const stop = stops[index];
    if (!stop) return;
    const next = stops[index + 1] ?? stops[index - 1];
    edit((current) => current.filter((s) => s.key !== stop.key));
    setAnnouncement(`${stop.name} removida do roteiro.`);
    focusLater(next ? stopControlId(next.key, "remove") : SEARCH_ID);
  }

  function handleDurationChange(index: number, value: number | null) {
    edit((current) =>
      current.map((s, i) => (i === index ? { ...s, durationMinutes: value === null ? null : clampMinutes(value) } : s)),
    );
  }

  function handleDurationBlur(index: number) {
    if (stops[index]?.durationMinutes !== null) return;
    edit((current) => current.map((s, i) => (i === index ? { ...s, durationMinutes: 0 } : s)));
  }

  /* ───────── Servidor ───────── */

  async function persist(list: DraftStop[]): Promise<MicroTrip> {
    const res = await saveMicroTripStops(id, { stops: draftToInput(list) });
    applyServer(res.microTrip);
    return res.microTrip;
  }

  async function handleSave() {
    setBusy("save");
    try {
      const saved = await persist(stops);
      if (saved.stops.length >= 2 && !saved.route) {
        toast.warning("Roteiro salvo, mas não foi possível calcular o percurso agora.");
      } else {
        toast.success("Roteiro salvo!");
      }
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  /** "Recalcular": reenvia as paradas salvas (mesmo PUT) quando o motor de roteiros falhou. */
  async function handleRecalculate() {
    setBusy("recalc");
    try {
      const saved = await persist(savedStops);
      if (saved.route) toast.success("Percurso calculado!");
      else toast.error("O cálculo do percurso continua indisponível. Tente de novo em instantes.");
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  /** Otimiza a ordem. Com alterações pendentes, salva antes (o servidor otimiza o roteiro salvo). */
  async function handleOptimize() {
    if (!trip) return;
    setBusy("optimize");
    try {
      const current = dirty ? await persist(stops) : trip;
      const before = current.route?.distanceKm ?? null;
      const res = await optimizeMicroTrip(id);
      applyServer(res.microTrip);
      const after = res.microTrip.route?.distanceKm ?? null;
      if (before !== null && after !== null) {
        toast.success(
          after < before
            ? `Roteiro otimizado: ${formatDistance(before)} → ${formatDistance(after)}`
            : `A ordem atual já era a mais curta (${formatDistance(after)}).`,
          // É o resultado principal da ação: fica mais tempo na tela que os outros avisos.
          { duration: 8000 },
        );
      } else {
        toast.success("Roteiro otimizado!");
      }
      setAnnouncement(`Nova ordem: ${res.microTrip.stops.map((s, i) => `${i + 1}. ${s.name}`).join(", ")}.`);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  async function handleUpdate(input: MicroTripUpdateInput) {
    const res = await updateMicroTrip(id, input);
    mutate(() => res.microTrip);
    setDialog(null);
    toast.success("Dados atualizados!");
  }

  async function handleRate(rating: number) {
    if (!trip) return;
    const completing = trip.status !== "realizada";
    try {
      const res = await updateMicroTrip(id, completing ? { status: "realizada", rating } : { rating });
      mutate(() => res.microTrip);
      setDialog(null);
      toast.success(completing ? "Micro viagem marcada como realizada!" : "Avaliação atualizada!");
    } catch (err) {
      toast.error(getErrorMessage(err));
      throw err;
    }
  }

  async function handleDelete() {
    try {
      await deleteMicroTrip(id);
      toast.success("Micro viagem excluída.");
      setDialog(null);
      router.replace("/micro-viagens");
    } catch (err) {
      toast.error(getErrorMessage(err));
      setDialog(null);
    }
  }

  /* ───────── Render ───────── */

  if (error) {
    const notFound = error instanceof ApiClientError && error.status === 404;
    return (
      <div className="space-y-6">
        <BackLink href="/micro-viagens" label="Micro viagens" />
        <ErrorState
          title={notFound ? "Micro viagem não encontrada" : "Não foi possível carregar"}
          message={notFound ? "Ela pode ter sido excluída ou não pertence à sua conta." : error.message}
          onRetry={notFound ? undefined : reload}
        />
      </div>
    );
  }

  if (loading || !trip) {
    return (
      <div role="status" className="space-y-6">
        <span className="sr-only">Carregando micro viagem…</span>
        <Skeleton className="h-9 w-40 rounded-full" />
        <div className="space-y-3 rounded-2xl bg-surface p-5 shadow-card sm:p-6">
          <Skeleton className="h-6 w-24 rounded-full" />
          <Skeleton className="h-9 w-2/3" />
          <div className="flex gap-2">
            <Skeleton className="h-8 w-28" />
            <Skeleton className="h-8 w-24" />
            <Skeleton className="h-8 w-20" />
          </div>
        </div>
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
          <Skeleton className={`${MAP_HEIGHT} rounded-card`} />
          <Skeleton className="h-96 rounded-2xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <BackLink href="/micro-viagens" label="Micro viagens" />

      <MicroTripHeader
        microTrip={trip}
        onEdit={() => setDialog("edit")}
        onRate={() => setDialog("rate")}
        onDelete={() => setDialog("delete")}
      />

      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-8">
        <div className="min-w-0 space-y-4 lg:sticky lg:top-24">
          <figure>
            <MicroTripMap
              center={{ latitude: trip.latitude, longitude: trip.longitude }}
              stops={mapStops}
              className={MAP_HEIGHT}
            />
            <figcaption className="sr-only">
              Mapa de {trip.city} com {stops.length} {stops.length === 1 ? "parada" : "paradas"} numeradas na ordem de
              visita. A lista de paradas ao lado tem as mesmas informações.
            </figcaption>
          </figure>
          <RouteSummaryCard
            route={trip.route}
            savedStops={trip.stops.length}
            currentStops={stops.length}
            dirty={dirty}
            onRecalculate={handleRecalculate}
            recalculating={busy === "recalc"}
            disabled={busy !== null}
          />
        </div>

        <MicroTripStopsPanel
          stops={stops}
          latitude={trip.latitude}
          longitude={trip.longitude}
          dirty={dirty}
          busy={busy}
          onAdd={handleAdd}
          onMove={handleMove}
          onRemove={handleRemove}
          onDurationChange={handleDurationChange}
          onDurationBlur={handleDurationBlur}
          onSave={handleSave}
          onDiscard={() => {
            setDraft(null);
            setAnnouncement("Alterações descartadas.");
          }}
          onOptimize={handleOptimize}
          searchId={SEARCH_ID}
        />
      </div>

      {dialog === "edit" ? (
        <EditMicroTripDialog microTrip={trip} onClose={() => setDialog(null)} onSubmit={handleUpdate} />
      ) : null}
      {dialog === "rate" ? (
        <RateMicroTripDialog
          microTripTitle={trip.title}
          intent={trip.status === "realizada" ? "rate" : "complete"}
          initialRating={trip.rating}
          onClose={() => setDialog(null)}
          onSubmit={handleRate}
        />
      ) : null}
      <ConfirmDialog
        open={dialog === "delete"}
        onClose={() => setDialog(null)}
        onConfirm={handleDelete}
        danger
        title="Excluir esta micro viagem?"
        description={`“${trip.title}” e o seu roteiro serão removidos permanentemente. Essa ação não pode ser desfeita.`}
        confirmLabel="Excluir micro viagem"
      />
    </div>
  );
}
