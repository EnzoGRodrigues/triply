import { requireUser } from "@/server/auth/session";
import { json } from "@/server/http/response";
import { apiRoute } from "@/server/http/route";
import { parseWith } from "@/server/http/validation";
import { placeSearchSchema } from "@/server/micro-trips/schemas";
import { searchPlaces } from "@/server/micro-trips/service";
import type { PlaceSearchResponse } from "@/types/api";

export const GET = apiRoute(async (request) => {
  await requireUser();
  const params = request.nextUrl.searchParams;
  const { q, lat, lon } = parseWith(placeSearchSchema, {
    q: params.get("q") ?? undefined,
    lat: params.get("lat") ?? undefined,
    lon: params.get("lon") ?? undefined,
  });

  const results = await searchPlaces(q, lat, lon);
  return json<PlaceSearchResponse>({ results });
});
