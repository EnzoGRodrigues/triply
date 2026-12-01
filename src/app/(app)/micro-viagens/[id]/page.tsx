import { Suspense } from "react";
import type { Metadata } from "next";
import { MicroTripDetail } from "@/components/MicroTripDetail";
import { Skeleton } from "@/components/ui/Skeleton";

export const metadata: Metadata = { title: "Micro viagem" };

/** Mesmo formato de `PageProps<"/micro-viagens/[id]">` (escrito à mão para não depender do typegen). */
interface MicroTripPageProps {
  params: Promise<{ id: string }>;
}

export default function MicroTripPage({ params }: MicroTripPageProps) {
  return (
    // `params` é dado de requisição: precisa ser lido dentro de Suspense (Cache Components).
    <Suspense fallback={<Skeleton className="h-[34rem] rounded-2xl" />}>
      <MicroTripContent params={params} />
    </Suspense>
  );
}

async function MicroTripContent({ params }: MicroTripPageProps) {
  const { id } = await params;
  return <MicroTripDetail id={id} />;
}
