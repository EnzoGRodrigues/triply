import { requireUser } from "@/server/auth/session";
import { apiRoute } from "@/server/http/route";
import { json } from "@/server/http/response";
import { serializeMicroTrip } from "@/server/micro-trips/serialize";
import { optimizeMicroTrip } from "@/server/micro-trips/service";
import type { MicroTripResponse } from "@/types/api";

type Context = RouteContext<"/api/micro-trips/[id]/optimize">;

export const POST = apiRoute<Context>(async (_request, { params }) => {
  const user = await requireUser();
  const { id } = await params;

  const row = await optimizeMicroTrip(user.id, id);
  return json<MicroTripResponse>({ microTrip: serializeMicroTrip(row) });
});
