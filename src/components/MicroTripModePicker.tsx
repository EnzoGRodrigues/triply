"use client";

import { useId } from "react";
import { cn } from "@/lib/cn";
import { MICRO_TRIP_MODE_OPTIONS } from "@/lib/micro-trip-format";
import type { MicroTripMode } from "@/types/api";
import { MicroTripModeIcon } from "./MicroTripModeIcon";

interface MicroTripModePickerProps {
  value: MicroTripMode;
  onChange: (value: MicroTripMode) => void;
  label?: string;
  className?: string;
}

/**
 * Escolha do modo de deslocamento (A pé · Bicicleta · Transporte público · Carro).
 * Mesmo visual do controle segmentado, em grade 2×2 para caber “Transporte público” no celular.
 * Radios nativos escondidos: setas do teclado e leitor de tela funcionam sem código extra.
 */
export function MicroTripModePicker({ value, onChange, label = "Como você vai se deslocar", className }: MicroTripModePickerProps) {
  const name = useId();

  return (
    <fieldset className={cn("min-w-0", className)}>
      <legend className="mb-1.5 text-sm font-medium text-text">{label}</legend>
      <div className="grid grid-cols-2 gap-1 rounded-2xl bg-primary-soft p-1">
        {MICRO_TRIP_MODE_OPTIONS.map((option) => (
          <label key={option.value} className="relative min-w-0 cursor-pointer">
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
              className="peer sr-only"
            />
            <span
              className={cn(
                "flex h-11 items-center justify-center gap-1.5 rounded-xl px-2 text-center text-sm font-medium leading-tight text-primary transition-all duration-200",
                "hover:bg-white/50 peer-checked:bg-primary peer-checked:text-white peer-checked:shadow-sm peer-checked:hover:bg-primary",
                "peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary",
              )}
            >
              <MicroTripModeIcon mode={option.value} className="size-4 shrink-0" />
              {option.label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
