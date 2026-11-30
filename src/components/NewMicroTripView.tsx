"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { MapPinned, Route, WandSparkles } from "lucide-react";
import { toast } from "sonner";
import { createMicroTrip } from "@/lib/api-client";
import type { MicroTripInput } from "@/types/api";
import { MicroTripForm } from "./MicroTripForm";
import { BackLink } from "./ui/BackLink";
import { PageHeader } from "./ui/PageHeader";

const STEPS = [
  { icon: MapPinned, title: "Escolha a cidade", text: "Ela centraliza o mapa e a busca de lugares." },
  { icon: Route, title: "Adicione as paradas", text: "Museus, parques, restaurantes… na ordem que quiser." },
  { icon: WandSparkles, title: "Otimize o percurso", text: "O Triply reordena as paradas para andar menos." },
];

/** Tela "Nova micro viagem". */
export function NewMicroTripView() {
  const router = useRouter();
  // Com Cache Components a rota fica "viva" em segundo plano: trocar a key zera o formulário.
  const [formKey, setFormKey] = useState(0);

  async function handleSubmit(input: MicroTripInput) {
    const { microTrip } = await createMicroTrip(input);
    toast.success("Micro viagem criada! Agora adicione as paradas.");
    setFormKey((k) => k + 1);
    router.push(`/micro-viagens/${microTrip.id}`);
  }

  return (
    <div className="space-y-6">
      <BackLink href="/micro-viagens" label="Micro viagens" />
      <PageHeader title="Nova micro viagem" subtitle="Um roteiro de um dia dentro de uma cidade." />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:gap-8">
        <MicroTripForm key={formKey} onSubmit={handleSubmit} />
        <aside aria-labelledby="micro-how-title" className="rounded-2xl bg-surface p-5 shadow-card sm:p-6">
          <h2 id="micro-how-title" className="font-display text-lg font-medium text-text">
            Como funciona
          </h2>
          <ol className="mt-4 space-y-4">
            {STEPS.map(({ icon: Icon, title, text }, i) => (
              <li key={title} className="flex gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary-soft text-primary">
                  <Icon className="size-5" aria-hidden />
                </span>
                <span className="min-w-0">
                  <span className="block font-medium text-text">
                    {i + 1}. {title}
                  </span>
                  <span className="block text-sm text-text-muted">{text}</span>
                </span>
              </li>
            ))}
          </ol>
        </aside>
      </div>
    </div>
  );
}
