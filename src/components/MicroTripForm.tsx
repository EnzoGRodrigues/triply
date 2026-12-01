"use client";

import { useState, type FormEvent } from "react";
import { Check } from "lucide-react";
import { toast } from "sonner";
import { getErrorMessage, getFieldErrors } from "@/lib/api-client";
import type { DestinationResult, MicroTripInput, MicroTripMode } from "@/types/api";
import { DestinationAutocomplete } from "./DestinationAutocomplete";
import { MicroTripModePicker } from "./MicroTripModePicker";
import { Button } from "./ui/Button";
import { ButtonLink } from "./ui/ButtonLink";
import { DateField } from "./ui/DateField";
import { TextField } from "./ui/TextField";
import { Textarea } from "./ui/Textarea";

interface MicroTripFormProps {
  /** Cria a micro viagem. Deve lançar em caso de erro (o formulário mostra os erros por campo/toast). */
  onSubmit: (input: MicroTripInput) => Promise<void>;
}

/** Erros da API em `latitude`/`longitude`/`region`… aparecem no campo da cidade. */
const CITY_FIELDS = ["city", "region", "country", "countryCode", "latitude", "longitude"];

function normalizeFieldErrors(fields: Record<string, string>): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [key, message] of Object.entries(fields)) {
    const target = CITY_FIELDS.includes(key) ? "city" : key;
    result[target] ??= message;
  }
  return result;
}

const FIELD_IDS: Record<string, string> = {
  title: "micro-title",
  city: "micro-city",
  date: "micro-date",
  notes: "micro-notes",
};

/** Formulário de criação de micro viagem: título, cidade (com coordenadas), data, modo e observações. */
export function MicroTripForm({ onSubmit }: MicroTripFormProps) {
  const [title, setTitle] = useState("");
  const [cityText, setCityText] = useState("");
  const [city, setCity] = useState<DestinationResult | null>(null);
  const [date, setDate] = useState("");
  const [mode, setMode] = useState<MicroTripMode>("a_pe");
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  function clearError(field: string) {
    setErrors((prev) => {
      if (!(field in prev)) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  function focusFirstError(fields: Record<string, string>) {
    const first = ["title", "city", "date", "notes"].find((f) => fields[f]);
    if (first) document.getElementById(FIELD_IDS[first])?.focus();
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (!title.trim()) nextErrors.title = "Dê um título para a micro viagem.";
    if (!cityText.trim()) nextErrors.city = "Informe a cidade do roteiro.";
    else if (!city) nextErrors.city = "Escolha a cidade na lista de sugestões.";
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length || !city) {
      focusFirstError(nextErrors);
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({
        title: title.trim(),
        city: city.name,
        region: city.region,
        country: city.country,
        countryCode: city.countryCode,
        latitude: city.latitude,
        longitude: city.longitude,
        date: date || null,
        mode,
        notes: notes.trim() || null,
      });
    } catch (error) {
      const fields = normalizeFieldErrors(getFieldErrors(error));
      if (Object.keys(fields).length) {
        setErrors(fields);
        focusFirstError(fields);
      }
      toast.error(Object.keys(fields).length ? "Revise os campos destacados." : getErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5 rounded-2xl bg-surface p-5 shadow-card sm:p-6">
      <TextField
        id={FIELD_IDS.title}
        label="Título"
        value={title}
        onChange={(v) => {
          setTitle(v);
          clearError("title");
        }}
        placeholder="Ex.: Um dia no centro histórico"
        error={errors.title}
        maxLength={120}
        required
      />

      <DestinationAutocomplete
        id={FIELD_IDS.city}
        label="Cidade"
        value={cityText}
        onChange={(text) => {
          setCityText(text);
          setCity(null);
          clearError("city");
        }}
        onSelect={(result) => {
          setCityText(result.label);
          setCity(result);
          clearError("city");
        }}
        error={errors.city}
      />

      <DateField
        id={FIELD_IDS.date}
        label="Data do passeio (opcional)"
        value={date}
        onChange={(v) => {
          setDate(v);
          clearError("date");
        }}
        error={errors.date}
        containerClassName="sm:max-w-xs"
      />

      <MicroTripModePicker
        value={mode}
        onChange={(v) => {
          setMode(v);
          clearError("mode");
        }}
      />
      {errors.mode ? <p className="-mt-3 text-xs text-danger-text">{errors.mode}</p> : null}

      <Textarea
        id={FIELD_IDS.notes}
        label="Observações (opcional)"
        value={notes}
        onChange={(v) => {
          setNotes(v);
          clearError("notes");
        }}
        placeholder="Algo para lembrar no dia: horários, reservas, com quem vai…"
        error={errors.notes}
        maxLength={2000}
      />

      <div className="flex flex-col-reverse gap-3 pt-1 sm:flex-row sm:justify-end">
        <ButtonLink href="/micro-viagens" variant="ghost" className="max-sm:w-full">
          Cancelar
        </ButtonLink>
        <Button
          type="submit"
          loading={submitting}
          icon={<Check className="size-[18px]" aria-hidden />}
          className="max-sm:w-full sm:min-w-36"
        >
          Criar e montar roteiro
        </Button>
      </div>
    </form>
  );
}
