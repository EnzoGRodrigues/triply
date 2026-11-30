import { after } from "next/server";

import { requireUser } from "@/server/auth/session";
import { apiRoute } from "@/server/http/route";
import { created, json } from "@/server/http/response";
import { parseBody, parseWith } from "@/server/http/validation";
import { wakeEngine } from "@/server/micro-trips/engine";
import { microTripInputSchema, microTripListQuerySchema } from "@/server/micro-trips/schemas";
import { serializeMicroTrip } from "@/server/micro-trips/serialize";
import { createMicroTrip, listMicroTrips } from "@/server/micro-trips/service";
import type { MicroTripListResponse, MicroTripResponse } from "@/types/api";

export const GET = apiRoute(async (request) => {
  const user = await requireUser();
  const { status } = parseWith(microTripListQuerySchema, {
    status: request.nextUrl.searchParams.get("status") || undefined,
  });

  const rows = await listMicroTrips(user.id, status);
  // Quem abre as micro viagens logo vai buscar lugares: acorda o motor de roteiros antes.
  after(wakeEngine);
  return json<MicroTripListResponse>({ microTrips: rows.map(serializeMicroTrip) });
});

export const POST = apiRoute(async (request) => {
  const user = await requireUser();
  const input = await parseBody(request, microTripInputSchema);

  const row = await createMicroTrip(user.id, input);
  after(wakeEngine);
  return created<MicroTripResponse>({ microTrip: serializeMicroTrip(row) });
});
