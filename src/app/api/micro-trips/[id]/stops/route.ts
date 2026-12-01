import { requireUser } from "@/server/auth/session";
import { apiRoute } from "@/server/http/route";
import { json } from "@/server/http/response";
import { parseBody } from "@/server/http/validation";
import { microTripStopsSchema } from "@/server/micro-trips/schemas";
import { serializeMicroTrip } from "@/server/micro-trips/serialize";
import { saveMicroTripStops } from "@/server/micro-trips/service";
import type { MicroTripResponse } from "@/types/api";

type Context = RouteContext<"/api/micro-trips/[id]/stops">;

export const PUT = apiRoute<Context>(async (request, { params }) => {
  const user = await requireUser();
  const { id } = await params;
  const input = await parseBody(request, microTripStopsSchema);

  const row = await saveMicroTripStops(user.id, id, input);
  return json<MicroTripResponse>({ microTrip: serializeMicroTrip(row) });
});
