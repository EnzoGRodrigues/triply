import type { Metadata } from "next";
import { MicroTripsView } from "@/components/MicroTripsView";

export const metadata: Metadata = { title: "Micro viagens" };

export default function MicroTripsPage() {
  return <MicroTripsView />;
}
