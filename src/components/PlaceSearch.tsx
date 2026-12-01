"use client";

import { useEffect, useId, useState, type FocusEvent, type KeyboardEvent } from "react";
import { LoaderCircle, MapPin, Plus, Search, SearchX, TriangleAlert } from "lucide-react";
import { getErrorMessage, isAbortError, searchPlaces } from "@/lib/api-client";
import { cn } from "@/lib/cn";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import type { PlaceResult } from "@/types/api";
import { TextField } from "./ui/TextField";

interface PlaceSearchProps {
  /** Centro da busca (centro da cidade da micro viagem). */
  latitude: number;
  longitude: number;
  /** Lugar escolhido — o pai adiciona ao fim do roteiro. */
  onAdd: (place: PlaceResult) => void;
  disabled?: boolean;
  /** Texto de ajuda abaixo do campo (ex.: limite de paradas atingido). */
  hint?: string;
  id?: string;
}

interface Fetched {
  q: string;
  status: "ready" | "error";
  results: PlaceResult[];
  message?: string;
}

const MIN_CHARS = 2;

/**
 * Campo "Adicionar parada" com autocomplete de lugares perto da cidade (`/api/places`).
 * Mesmo padrão ARIA combobox do `DestinationAutocomplete`: setas, Enter e Esc funcionam.
 */
export function PlaceSearch({ latitude, longitude, onAdd, disabled, hint, id }: PlaceSearchProps) {
  const uid = useId();
  const inputId = id ?? `${uid}-input`;
  const listId = `${uid}-list`;

  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [fetched, setFetched] = useState<Fetched | null>(null);
  /** Sobe a cada "Tentar de novo": refaz a mesma busca depois de uma falha. */
  const [attempt, setAttempt] = useState(0);

  const query = text.trim();
  const debouncedQuery = useDebouncedValue(query, 300);
  const searchEnabled = !disabled && debouncedQuery.length >= MIN_CHARS;

  useEffect(() => {
    if (!searchEnabled) return;
    const controller = new AbortController();
    searchPlaces(debouncedQuery, latitude, longitude, controller.signal).then(
      (res) => setFetched({ q: debouncedQuery, status: "ready", results: res.results }),
      (err: unknown) => {
        if (isAbortError(err)) return;
        setFetched({ q: debouncedQuery, status: "error", results: [], message: getErrorMessage(err) });
      },
    );
    return () => controller.abort();
  }, [searchEnabled, debouncedQuery, latitude, longitude, attempt]);

  const settled = fetched && fetched.q === query ? fetched : null;
  const results = settled?.results ?? [];
  const loading = query.length >= MIN_CHARS && !settled;
  const showList = open && !disabled && query.length >= MIN_CHARS;
  const active = activeIndex >= 0 && activeIndex < results.length ? activeIndex : -1;
  const optionId = (index: number) => `${uid}-opt-${index}`;

  /** Falhas costumam ser passageiras (motor de roteiros acordando): busca de novo o mesmo texto. */
  function retry() {
    setFetched(null);
    setAttempt((n) => n + 1);
  }

  function choose(place: PlaceResult) {
    onAdd(place);
    setText("");
    setOpen(false);
    setActiveIndex(-1);
    document.getElementById(inputId)?.focus();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (!showList) setOpen(true);
      if (results.length) setActiveIndex((i) => (i + 1) % results.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      if (results.length) setActiveIndex((i) => (i <= 0 ? results.length - 1 : i - 1));
    } else if (event.key === "Enter") {
      // Enter nunca envia o formulário em volta; só escolhe a sugestão destacada.
      event.preventDefault();
      if (showList && active >= 0) choose(results[active]);
    } else if (event.key === "Escape" && showList) {
      event.preventDefault();
      setOpen(false);
    }
  }

  function handleBlur(event: FocusEvent<HTMLDivElement>) {
    if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
  }

  let status: string;
  if (!showList) status = "";
  else if (loading) status = "Buscando lugares";
  else if (settled?.status === "error") status = "Não foi possível buscar lugares agora";
  else if (results.length === 0) status = "Nenhum lugar encontrado";
  else status = `${results.length} ${results.length === 1 ? "lugar encontrado" : "lugares encontrados"}`;

  return (
    <div className="relative" onBlur={handleBlur}>
      <TextField
        id={inputId}
        label="Adicionar parada"
        value={text}
        onChange={(value) => {
          setText(value);
          setOpen(true);
          setActiveIndex(-1);
        }}
        onFocus={() => {
          if (query.length >= MIN_CHARS) setOpen(true);
          if (settled?.status === "error") retry();
        }}
        onKeyDown={handleKeyDown}
        disabled={disabled}
        hint={hint}
        placeholder="Museu, parque, restaurante…"
        autoComplete="off"
        spellCheck={false}
        enterKeyHint="search"
        maxLength={100}
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showList && active >= 0 ? optionId(active) : undefined}
        trailing={<Search className="mr-1 size-5 text-text-muted" aria-hidden />}
      />

      <p className="sr-only" role="status" aria-live="polite">
        {status}
      </p>

      {showList ? (
        <ul
          id={listId}
          role="listbox"
          aria-label="Lugares encontrados"
          className="scrollbar-thin absolute left-0 right-0 top-[calc(1.625rem+52px)] z-20 mt-1 max-h-80 animate-rise overflow-auto rounded-xl border border-line/60 bg-surface py-1.5 shadow-xl"
        >
          {loading ? (
            <li role="presentation" className="flex items-center gap-2.5 px-4 py-3 text-sm text-text-muted">
              <LoaderCircle className="size-4 animate-spin" aria-hidden /> Buscando lugares…
            </li>
          ) : settled?.status === "error" ? (
            <li role="presentation" className="flex items-start gap-2.5 px-4 py-3 text-sm text-danger-text">
              <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span className="min-w-0 flex-1">
                {settled.message ?? "Não foi possível buscar lugares agora."}{" "}
                <button
                  type="button"
                  // Mantém o foco no campo (e a lista aberta) ao clicar.
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={retry}
                  className="font-semibold text-primary underline underline-offset-2"
                >
                  Tentar de novo
                </button>
              </span>
            </li>
          ) : results.length === 0 ? (
            <li role="presentation" className="flex items-center gap-2.5 px-4 py-3 text-sm text-text-muted">
              <SearchX className="size-4 shrink-0" aria-hidden /> Nenhum lugar encontrado para “{query}”.
            </li>
          ) : (
            results.map((place, index) => (
              <li
                key={place.id}
                id={optionId(index)}
                role="option"
                aria-selected={index === active}
                // Evita que o input perca o foco antes do clique registrar.
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(place)}
                onMouseMove={() => setActiveIndex(index)}
                className={cn(
                  "flex cursor-pointer items-center gap-3 px-4 py-2.5 transition-colors",
                  index === active ? "bg-primary-faint" : "hover:bg-primary-faint/60",
                )}
              >
                <MapPin className="size-[18px] shrink-0 text-primary" aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[0.95rem] font-medium text-text">{place.name}</span>
                  {place.category || place.address ? (
                    <span className="block truncate text-xs text-text-muted">
                      {[place.category, place.address].filter(Boolean).join(" · ")}
                    </span>
                  ) : null}
                </span>
                <Plus className="size-4 shrink-0 text-primary" aria-hidden />
              </li>
            ))
          )}
        </ul>
      ) : null}
    </div>
  );
}
