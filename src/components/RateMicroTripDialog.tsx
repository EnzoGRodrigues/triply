"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { Button } from "./ui/Button";
import { Dialog } from "./ui/Dialog";
import { StarRating } from "./ui/StarRating";

interface RateMicroTripDialogProps {
  /** Título da micro viagem (descrição do diálogo). */
  microTripTitle: string;
  /** `complete` = marcar como realizada; `rate` = só alterar a avaliação. */
  intent: "complete" | "rate";
  initialRating: number | null;
  onClose: () => void;
  /** Envia a avaliação. Deve lançar em caso de erro (o diálogo continua aberto). */
  onSubmit: (rating: number) => Promise<void>;
}

/**
 * Diálogo "Como foi o passeio?" com estrelas de 1 a 5 (mesmas estrelas do relato de viagem).
 * Monte-o só enquanto estiver aberto — assim a avaliação sempre começa da salva.
 */
export function RateMicroTripDialog({
  microTripTitle,
  intent,
  initialRating,
  onClose,
  onSubmit,
}: RateMicroTripDialogProps) {
  const [rating, setRating] = useState<number | null>(initialRating);
  const [busy, setBusy] = useState(false);

  async function handleSubmit() {
    if (!rating) return;
    setBusy(true);
    try {
      await onSubmit(rating);
    } catch {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title="Como foi o passeio?"
      description={microTripTitle}
      size="sm"
      dismissible={!busy}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            Cancelar
          </Button>
          <Button
            onClick={handleSubmit}
            loading={busy}
            disabled={!rating}
            icon={<Check className="size-[18px]" aria-hidden />}
          >
            {intent === "complete" ? "Marcar como realizada" : "Salvar avaliação"}
          </Button>
        </>
      }
    >
      <div className="pb-2">
        <StarRating value={rating} onChange={setRating} size={34} label="Sua avaliação (obrigatória)" />
        <p className="mt-2 text-sm text-text-muted">
          {intent === "complete"
            ? "A micro viagem passa para “Realizadas”. Você ainda poderá ver o mapa e ajustar as paradas."
            : "Escolha de 1 a 5 estrelas."}
        </p>
      </div>
    </Dialog>
  );
}
