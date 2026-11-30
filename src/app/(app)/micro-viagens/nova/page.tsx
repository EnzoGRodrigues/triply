import type { Metadata } from "next";
import { NewMicroTripView } from "@/components/NewMicroTripView";

export const metadata: Metadata = { title: "Nova micro viagem" };

export default function NewMicroTripPage() {
  return <NewMicroTripView />;
}
