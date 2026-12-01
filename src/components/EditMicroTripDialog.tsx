"use client";

import { useId, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { getErrorMessage, getFieldErrors } from "@/lib/api-client";
import type { MicroTrip, MicroTripMode, MicroTripUpdateInput } from "@/types/api";
import { MicroTripModePicker } from "./MicroTripModePicker";
import { Button } from "./ui/Button";
import { DateField } from "./ui/DateField";
import { Dialog } from "./ui/Dialog";
import { TextField } from "./ui/TextField";
import { Textarea } from "./ui/Textarea";

interface EditMicroTripDialogProps {
  microTrip: MicroTrip;
  onClose: () => void;
  /** Salva (PATCH). Deve lançar em caso de erro. */
  onSubmit: (input: MicroTripUpdateInput) => Promise<void>;
}

/**
 * Diálogo "Editar dados": título, data, modo e observações.
 * Monte-o só enquanto estiver aberto — assim os campos sempre começam com os dados salvos.
 */
export function EditMicroTripDialog({ microTrip, onClose, onSubmit }: EditMicroTripDialogProps) {
  const formId = useId();
  const [title, setTitle] = useState(microTrip.title);
  const [date, setDate] = useState(microTrip.date ?? "");
  const [mode, setMode] = useState<MicroTripMode>(microTrip.mode);
  const [notes, setNotes] = useState(microTrip.notes ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!title.trim()) {
      setErrors({ title: "Dê um título para a micro viagem." });
      document.getElementById(`${formId}-title`)?.focus();
      return;
    }
    setBusy(true);
    try {
      await onSubmit({ title: title.trim(), date: date || null, mode, notes: notes.trim() || null });
    } catch (error) {
      const fields = getFieldErrors(error);
      if (Object.keys(fields).length) setErrors(fields);
      toast.error(Object.keys(fields).length ? "Revise os campos destacados." : getErrorMessage(error));
      setBusy(false);
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title="Editar micro viagem"
      description={`${microTrip.city} · a cidade não muda depois de criada.`}
      dismissible={!busy}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            Cancelar
          </Button>
          <Button type="submit" form={formId} loading={busy}>
            Salvar
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={handleSubmit} noValidate className="space-y-5 pb-2">
        <TextField
          id={`${formId}-title`}
          label="Título"
          value={title}
          onChange={(v) => {
            setTitle(v);
            setErrors((e) => ({ ...e, title: "" }));
          }}
          error={errors.title || undefined}
          maxLength={120}
          required
        />
        <DateField
          label="Data do passeio (opcional)"
          value={date}
          onChange={setDate}
          error={errors.date || undefined}
        />
        <MicroTripModePicker value={mode} onChange={setMode} />
        {errors.mode ? <p className="-mt-3 text-xs text-danger-text">{errors.mode}</p> : null}
        <Textarea
          label="Observações (opcional)"
          value={notes}
          onChange={setNotes}
          error={errors.notes || undefined}
          maxLength={2000}
        />
      </form>
    </Dialog>
  );
}
