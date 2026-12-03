import type { PlaceResult } from "@/types/api";

import { fetchJson } from "./http";

/**
 * Busca de lugares direto na Photon (geocoding do OpenStreetMap), usada só como plano B
 * quando o motor de roteiros em Java não consegue buscar (fora do ar ou recusado pela
 * Photon). Repete o que o Java faz em `roteiros/.../service/PlaceSearchService.java` e
 * `client/PhotonParser.java`: mesma caixa em volta do centro, mesmo formato de resultado e
 * as mesmas categorias em português, para a tela não perceber a diferença.
 */

const PHOTON_URL = "https://photon.komoot.io/api/";
/** A instância pública às vezes leva 10 a 13 s em buscas com várias palavras. */
const TIMEOUT_MS = 15_000;
/** Lugares quase não mudam: um dia no Data Cache do Next. */
const DATA_CACHE_SECONDS = 24 * 60 * 60;
/** Meia largura da caixa de busca em volta do centro (~35 km), como no Java. */
const BBOX_DEGREES = 0.35;
const LIMIT = 8;

interface PhotonFeature {
  geometry?: { coordinates?: unknown };
  properties?: Record<string, unknown>;
}

interface PhotonResponse {
  features?: PhotonFeature[];
}

const CATEGORY_BY_VALUE: Record<string, string> = {
  museum: "Museu",
  park: "Parque",
  restaurant: "Restaurante",
  fast_food: "Lanchonete",
  food_court: "Praça de alimentação",
  cafe: "Café",
  bakery: "Padaria",
  ice_cream: "Sorveteria",
  bar: "Bar",
  pub: "Bar",
  nightclub: "Balada",
  theatre: "Teatro",
  cinema: "Cinema",
  arts_centre: "Centro cultural",
  attraction: "Atração",
  viewpoint: "Mirante",
  place_of_worship: "Templo",
  church: "Igreja",
  cathedral: "Catedral",
  marketplace: "Mercado",
  mall: "Shopping",
  supermarket: "Supermercado",
  stadium: "Estádio",
  library: "Biblioteca",
  gallery: "Galeria",
  zoo: "Zoológico",
  aquarium: "Aquário",
  theme_park: "Parque de diversões",
  station: "Estação",
  subway_entrance: "Estação",
  bus_station: "Rodoviária",
  aerodrome: "Aeroporto",
  hotel: "Hotel",
  hostel: "Albergue",
  monument: "Monumento",
  memorial: "Memorial",
  castle: "Castelo",
  ruins: "Ruínas",
  artwork: "Obra de arte",
  university: "Universidade",
  square: "Praça",
  garden: "Jardim",
  beach: "Praia",
  peak: "Pico",
  waterfall: "Cachoeira",
  nature_reserve: "Reserva natural",
  information: "Informações turísticas",
  picnic_site: "Área de piquenique",
  sports_centre: "Centro esportivo",
  hospital: "Hospital",
  pharmacy: "Farmácia",
};

const CATEGORY_BY_KEY: Record<string, string> = {
  shop: "Loja",
  historic: "Histórico",
};

/** Texto do campo (número também vale, como `osm_id`); `null` se ausente ou vazio. */
function text(props: Record<string, unknown>, field: string): string | null {
  const value = props[field];
  if (typeof value !== "string" && typeof value !== "number") return null;
  const trimmed = String(value).trim();
  return trimmed === "" ? null : trimmed;
}

function category(props: Record<string, unknown>): string | null {
  const value = text(props, "osm_value");
  const key = text(props, "osm_key");
  return (value && CATEGORY_BY_VALUE[value]) || (key && CATEGORY_BY_KEY[key]) || null;
}

/** "Rua, número - bairro", com o que existir; `null` se não houver nada. */
function address(props: Record<string, unknown>): string | null {
  const street = text(props, "street");
  const number = text(props, "housenumber");
  const district = text(props, "district") ?? text(props, "locality");
  const streetPart = street === null ? null : number === null ? street : `${street}, ${number}`;
  if (streetPart !== null && district !== null) return `${streetPart} - ${district}`;
  return streetPart ?? district;
}

function toPlace(feature: PhotonFeature): PlaceResult | null {
  const props = feature.properties ?? {};
  const name = text(props, "name");
  const osmType = text(props, "osm_type");
  const osmId = text(props, "osm_id");
  const coords = feature.geometry?.coordinates;
  if (name === null || osmType === null || osmId === null) return null;
  if (!Array.isArray(coords) || typeof coords[0] !== "number" || typeof coords[1] !== "number") return null;
  // GeoJSON guarda [longitude, latitude].
  return {
    id: `${osmType}${osmId}`,
    name,
    address: address(props),
    category: category(props),
    latitude: coords[1],
    longitude: coords[0],
  };
}

const coord = (value: number) => value.toFixed(5);

/** Lugares perto de um ponto (centro da cidade). `null` se a Photon falhar. */
export async function searchPhotonPlaces(q: string, lat: number, lon: number): Promise<PlaceResult[] | null> {
  const bbox = [
    Math.max(-180, lon - BBOX_DEGREES),
    Math.max(-90, lat - BBOX_DEGREES),
    Math.min(180, lon + BBOX_DEGREES),
    Math.min(90, lat + BBOX_DEGREES),
  ];
  const params = new URLSearchParams({
    q: q.trim(),
    lat: coord(lat),
    lon: coord(lon),
    limit: String(LIMIT),
    bbox: bbox.map(coord).join(","),
  });
  const data = await fetchJson<PhotonResponse>(`${PHOTON_URL}?${params}`, {
    timeoutMs: TIMEOUT_MS,
    revalidate: DATA_CACHE_SECONDS,
  });
  if (!data || !Array.isArray(data.features)) return null;

  const seen = new Set<string>();
  const places: PlaceResult[] = [];
  for (const feature of data.features) {
    if (places.length >= LIMIT) break;
    const place = toPlace(feature);
    if (place && !seen.has(place.id)) {
      seen.add(place.id);
      places.push(place);
    }
  }
  return places;
}
