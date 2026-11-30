import { Bike, Car, Footprints, TrainFront } from "lucide-react";
import type { MicroTripMode } from "@/types/api";

const ICONS = { a_pe: Footprints, bicicleta: Bike, transporte_publico: TrainFront, carro: Car } as const;

/** Ícone do modo de deslocamento da micro viagem. */
export function MicroTripModeIcon({ mode, className }: { mode: MicroTripMode; className?: string }) {
  const Icon = ICONS[mode];
  return <Icon className={className} aria-hidden />;
}
