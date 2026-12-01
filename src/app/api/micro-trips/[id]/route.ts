import { after } from "next/server";

import { requireUser } from "@/server/auth/session";
import { apiRoute } from "@/server/http/route";
import { json, noContent } from "@/server/http/response";
import { parseBody } from "@/server/http/validation";
import { wakeEngine } from "@/server/micro-trips/engine";
import { microTripUpdateSchema } from "@/server/micro-trips/schemas";
import { serializeMicroTrip } from "@/server/micro-trips/serialize";
import { deleteMicroTrip, getMicroTrip, updateMicroTrip } from "@/server/micro-trips/service";
import type { MicroTripResponse } from "@/types/api";

type Context = RouteContext<"/api/micro-trips/[id]">;

export const GET = apiRoute<Context>(async (_request, { params }) => {
  const user = await requireUser();
  const { id } = await params;

  const row = await getMicroTrip(user.id, id);
  after(wakeEngine);
  return json<MicroTripResponse>({ microTrip: serializeMicroTrip(row) });
});

export const PATCH = apiRoute<Context>(async (request, { params }) => {
  const user = await requireUser();
  const { id } = await params;
  const input = await parseBody(request, microTripUpdateSchema);

  const row = await updateMicroTrip(user.id, id, input);
  return json<MicroTripResponse>({ microTrip: serializeMicroTrip(row) });
});

export const DELETE = apiRoute<Context>(async (_request, { params }) => {
  const user = await requireUser();
  const { id } = await params;

  await deleteMicroTrip(user.id, id);
  return noContent();
});
