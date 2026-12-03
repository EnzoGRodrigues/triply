/**
 * Dados de demonstração, compartilhados pelos dois bancos:
 *  - memória: o store se popula sozinho com isto no primeiro acesso;
 *  - Postgres: `npm run db:seed` grava exatamente os mesmos registros.
 *
 * São 6 contas fixas (a do Enzo e as de 5 pessoas do grupo), todas com a mesma senha pública
 * de demonstração. Cada conta tem a SUA PRÓPRIA CÓPIA das 7 viagens de demonstração: dá para
 * apresentar por qualquer uma delas, e o que uma edita não aparece para as outras.
 *
 * Os ids são FIXOS de propósito: depois de um *cold start* (ex.: na Vercel) o cookie JWT de
 * cada conta e links como `/viagens/<id>` continuam válidos. Os 6 usuários e as 7 viagens do
 * Enzo têm ids escritos aqui; as 35 viagens das demais contas têm ids DERIVADOS (ver
 * `deterministicUuid`), então são sempre os mesmos. As datas de criação também são fixas,
 * para as respostas serem idênticas entre reinícios.
 */

import { createHash } from "node:crypto";

import type { MicroTripRoute, NewMicroTrip, NewMicroTripStop, NewTrip, NewUser } from "./types";

export const DEMO_PASSWORD = "triply123";

/** Conta principal de demonstração (Enzo): seus ids nunca mudam. */
export const DEMO_USER_ID = "c2ff10ff-7778-4236-97ac-4a588381f0d3";

export interface DemoAccount {
  id: string;
  name: string;
  email: string;
}

/** As contas de demonstração, todas com `DEMO_PASSWORD`. A primeira é a conta principal. */
export const DEMO_ACCOUNTS: readonly DemoAccount[] = [
  { id: DEMO_USER_ID, name: "Enzo Rodrigues", email: "enzo@triply.app" },
  { id: "52ac024c-75cf-4f01-aa3a-4338d9a3419e", name: "Tabata", email: "tabata@triply.app" },
  { id: "244d42a5-08f3-4dc4-8888-a13072e58e38", name: "Pietra", email: "pietra@triply.app" },
  { id: "c2c58085-dd9d-4e67-9bca-da062240d154", name: "Vitor", email: "vitor@triply.app" },
  { id: "3f98b248-281b-4e11-91f1-8785cc6006c5", name: "Wesley", email: "wesley@triply.app" },
  { id: "4c96bfb3-dcc8-4db5-baf9-f5beda6945e5", name: "Adilson", email: "adilson@triply.app" },
];

/** Momento de referência dos registros de demonstração. */
const SEED_AT = "2026-10-01T12:00:00.000Z";

/** Contas de demonstração (sem o hash da senha — ver `buildDemoData`). */
export function demoUsers(): Array<Omit<NewUser, "passwordHash"> & { id: string }> {
  return DEMO_ACCOUNTS.map((account) => ({ ...account, createdAt: new Date(SEED_AT) }));
}

/**
 * UUID v4 determinístico: 16 bytes do SHA-256 da semente, com os bits de versão (4) e de
 * variante (RFC 4122) ajustados — passa em `z.uuid()` como qualquer id gerado ao acaso.
 */
function deterministicUuid(seed: string): string {
  const bytes = createHash("sha256").update(seed).digest().subarray(0, 16);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = bytes.toString("hex");
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-");
}

/** Thumbnails de 1280 px validados em docs/research/seed-imagens.md (CC BY / CC BY-SA). */
const COVERS = {
  madrid:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/58/Plaza_Mayor_de_Madrid_-_01.jpg/1280px-Plaza_Mayor_de_Madrid_-_01.jpg",
  paris:
    "https://upload.wikimedia.org/wikipedia/commons/thumb/0/04/Panoramic_view_on_the_illuminated_7th_arrondissement_of_Paris_at_sunset_in_France.jpg/1280px-Panoramic_view_on_the_illuminated_7th_arrondissement_of_Paris_at_sunset_in_France.jpg",
  maragogi:
    "https://upload.wikimedia.org/wikipedia/commons/thumb/b/b0/Praia_do_paiva_-_Maragogi_-_Alagoas_%282%29.jpg/1280px-Praia_do_paiva_-_Maragogi_-_Alagoas_%282%29.jpg",
  bali: "https://upload.wikimedia.org/wikipedia/commons/thumb/3/32/Tanah_Lot%2C_Bali%2C_Indonesia%2C_20220827_0957_1098.jpg/1280px-Tanah_Lot%2C_Bali%2C_Indonesia%2C_20220827_0957_1098.jpg",
  barraGrande:
    "https://upload.wikimedia.org/wikipedia/commons/thumb/1/12/Barra_Grande_%2826070630347%29.jpg/1280px-Barra_Grande_%2826070630347%29.jpg",
  natal:
    "https://upload.wikimedia.org/wikipedia/commons/thumb/d/d0/Ponta_Negra_Beach%2C_Natal%2C_Brazil.jpg/1280px-Ponta_Negra_Beach%2C_Natal%2C_Brazil.jpg",
  tulum:
    "https://upload.wikimedia.org/wikipedia/commons/thumb/c/cb/Maya_ruins_at_Tulum_2023_-_beach.jpg/1280px-Maya_ruins_at_Tulum_2023_-_beach.jpg",
} as const;

const external = (url: string): NewTrip["cover"] => ({ kind: "external", url, source: "externa" });

/**
 * As 7 viagens de demonstração de UMA conta: 2 realizadas e 5 planejadas (2027). Objetos novos a
 * cada chamada. O Enzo (`DEMO_USER_ID`) fica com os ids escritos abaixo; as outras contas recebem
 * os mesmos dados com ids derivados do par (usuário, viagem) — fixos, mas distintos entre contas.
 */
export function demoTrips(userId: string): NewTrip[] {
  return tripTemplates().map((trip) => ({
    ...trip,
    id: userId === DEMO_USER_ID ? trip.id : deterministicUuid(`triply-demo-trip:${userId}:${trip.id}`),
  }));
}

function tripTemplates(): Array<NewTrip & { id: string }> {
  const at = () => new Date(SEED_AT);
  const base = { createdAt: at(), updatedAt: at() };

  return [
    // ───────── realizadas ─────────
    {
      ...base,
      id: "4c342300-4282-479d-8c6b-ea69e072a1ed",
      status: "realizada",
      destination: "Espanha",
      city: "Madrid",
      region: "Comunidade de Madri",
      country: "Espanha",
      countryCode: "ES",
      latitude: 40.4165,
      longitude: -3.70256,
      startDate: "2025-07-05",
      endDate: "2025-07-19",
      accommodation: "Madrid Downtown Hostel",
      activities: "Museu Nacional Centro de Arte Reina Sofía",
      transport: "aviao",
      currencyCode: "EUR",
      exchangeRate: 6.27,
      exchangeRateAt: at(),
      tempMin: 18,
      tempMax: 33,
      cover: external(COVERS.madrid),
      completedAt: new Date("2025-07-25T15:00:00Z"),
      rating: 4,
      companions: "familia",
      expenses: 16000.27,
      experience:
        "Minha viagem foi simplesmente incrível! Foram dias repletos de novas experiências, paisagens deslumbrantes e momentos inesquecíveis.",
    },
    {
      ...base,
      id: "c49664be-9594-4587-bafc-7fd7f77bcf04",
      status: "realizada",
      destination: "França",
      city: "Paris",
      region: "Ilha de França",
      country: "França",
      countryCode: "FR",
      latitude: 48.85341,
      longitude: 2.3488,
      startDate: "2024-04-12",
      endDate: "2024-04-22",
      accommodation: "Hôtel Le Marais Bastille",
      activities: "Torre Eiffel, Museu do Louvre e passeio de barco pelo Sena",
      transport: "aviao",
      currencyCode: "EUR",
      exchangeRate: 6.27,
      exchangeRateAt: at(),
      tempMin: 8,
      tempMax: 17,
      cover: external(COVERS.paris),
      completedAt: new Date("2024-04-30T12:00:00Z"),
      rating: 5,
      companions: "casal",
      expenses: 21450,
      experience:
        "Paris superou todas as expectativas: caminhadas à beira do Sena, museus incríveis e uma vista da Torre Eiffel que nunca vou esquecer.",
    },

    // ───────── planejadas ─────────
    {
      ...base,
      id: "20260f1d-c050-4ac7-ad2b-177070b8fd63",
      status: "planejada",
      destination: "Maragogi - Alagoas",
      city: "Maragogi",
      region: "Alagoas",
      country: "Brasil",
      countryCode: "BR",
      latitude: -9.01222,
      longitude: -35.2225,
      startDate: "2027-01-15",
      endDate: "2027-01-22",
      accommodation: "Pousada Maragogi Beach",
      activities: "Passeio de catamarã até as galés",
      transport: "aviao",
      currencyCode: "BRL",
      exchangeRate: 1,
      exchangeRateAt: at(),
      tempMin: 24.5,
      tempMax: 31,
      cover: external(COVERS.maragogi),
    },
    {
      ...base,
      id: "83988c25-a2c9-4eff-80f4-f8424cb2f325",
      status: "planejada",
      destination: "México",
      city: "Tulum",
      region: "Quintana Roo",
      country: "México",
      countryCode: "MX",
      latitude: 20.21173,
      longitude: -87.46325,
      startDate: "2027-06-10",
      endDate: "2027-06-21",
      accommodation: "Hostal Mulut Tulum",
      activities: "Mergulhar em um cenote e passear por Tulum",
      transport: "aviao",
      currencyCode: "MXN",
      exchangeRate: 0.29,
      exchangeRateAt: at(),
      tempMin: 24,
      tempMax: 32,
      cover: external(COVERS.tulum),
    },
    {
      ...base,
      id: "b7821cb8-78d6-4664-ab68-7377133463fb",
      status: "planejada",
      destination: "Indonésia",
      city: "Bali",
      region: "Bali",
      country: "Indonésia",
      countryCode: "ID",
      latitude: -8.4095,
      longitude: 115.18892,
      startDate: "2027-07-05",
      endDate: "2027-07-19",
      accommodation: "Villa em Ubud",
      activities: "Templo de Tanah Lot, trilha no vulcão Batur e surf em Uluwatu",
      transport: "aviao",
      currencyCode: "IDR",
      exchangeRate: 0.00028,
      exchangeRateAt: at(),
      tempMin: 23,
      tempMax: 31,
      cover: external(COVERS.bali),
    },
    {
      ...base,
      id: "7ef2ec4e-1c79-49df-a84a-c52eef49ce35",
      status: "planejada",
      destination: "Barra Grande - Piauí",
      city: "Barra Grande",
      region: "Piauí",
      country: "Brasil",
      countryCode: "BR",
      latitude: -2.91137,
      longitude: -41.40985,
      startDate: "2027-09-10",
      endDate: "2027-09-17",
      accommodation: "Pousada Kitesurf Barra Grande",
      activities: "Kitesurf e passeio de buggy pelas dunas",
      transport: "carro",
      currencyCode: "BRL",
      exchangeRate: 1,
      exchangeRateAt: at(),
      tempMin: 25,
      tempMax: 32,
      cover: external(COVERS.barraGrande),
    },
    {
      ...base,
      id: "41dccbbc-d73e-4ed3-aba0-6f6107887c6b",
      status: "planejada",
      destination: "Natal - Rio Grande do Norte",
      city: "Natal",
      region: "Rio Grande do Norte",
      country: "Brasil",
      countryCode: "BR",
      latitude: -5.795,
      longitude: -35.20944,
      startDate: "2027-11-20",
      endDate: "2027-11-27",
      accommodation: "Hotel Ponta Negra",
      activities: "Passeio de buggy em Genipabu e Praia de Ponta Negra",
      transport: "aviao",
      currencyCode: "BRL",
      exchangeRate: 1,
      exchangeRateAt: at(),
      tempMin: 24,
      tempMax: 30,
      cover: external(COVERS.natal),
    },
  ];
}

/* ───────────────────────────── Micro viagens ───────────────────────────── */

type DemoStop = Omit<NewMicroTripStop, "legDistanceKm" | "legMinutes"> & { id: string };

/**
 * Trechos e percurso de demonstração, calculados pelo motor de roteiros (Java) com as mesmas
 * paradas e o mesmo modo — gravados prontos para o seed não depender do serviço estar no ar.
 * `legs[i]` é o trecho da parada i para a i+1.
 */
interface DemoRoute {
  legs: Array<{ distanceKm: number; minutes: number }>;
  route: MicroTripRoute;
}

function withRoute(stops: DemoStop[], { legs, route }: DemoRoute): Pick<NewMicroTrip, "stops" | "route"> {
  return {
    route,
    stops: stops.map((stop, index) => ({
      ...stop,
      legDistanceKm: index === 0 ? null : legs[index - 1].distanceKm,
      legMinutes: index === 0 ? null : legs[index - 1].minutes,
    })),
  };
}

/**
 * As 2 micro viagens de demonstração de UMA conta (roteiros em São Paulo): uma planejada, com as
 * paradas fora da melhor ordem (a rota de otimização da API as reordena), e uma realizada. Ids como em
 * `demoTrips`: os do Enzo são fixos; os das outras contas são derivados do par (usuário, registro).
 */
export function demoMicroTrips(userId: string): NewMicroTrip[] {
  const id = (fixed: string) =>
    userId === DEMO_USER_ID ? fixed : deterministicUuid(`triply-demo-micro:${userId}:${fixed}`);

  return microTripTemplates().map((microTrip) => ({
    ...microTrip,
    id: id(microTrip.id),
    stops: microTrip.stops?.map((stop) => ({ ...stop, id: stop.id && id(stop.id) })),
  }));
}

function microTripTemplates(): Array<NewMicroTrip & { id: string }> {
  const at = () => new Date(SEED_AT);
  const base = { createdAt: at(), updatedAt: at() };
  const saoPaulo = {
    city: "São Paulo",
    region: "São Paulo",
    country: "Brasil",
    countryCode: "BR",
    latitude: -23.5475,
    longitude: -46.63611,
  };

  return [
    {
      ...base,
      ...saoPaulo,
      id: "8a7f3c52-41d6-4c8e-9b2a-6e0d1f5a7c31",
      status: "planejada",
      title: "Um dia na Paulista",
      date: "2027-03-13",
      mode: "a_pe",
      notes: "Começar cedo no MASP e terminar com um café perto da Casa das Rosas.",
      ...withRoute(PAULISTA_STOPS, PAULISTA_ROUTE),
    },
    {
      ...base,
      ...saoPaulo,
      id: "d3b9e1a4-7c25-4f6b-8e10-2a4c6d8f0b57",
      status: "realizada",
      title: "Centro histórico de São Paulo",
      date: "2026-08-22",
      mode: "transporte_publico",
      notes: "Sábado de sol. Almoço no Mercadão: sanduíche de mortadela e pastel de bacalhau.",
      completedAt: new Date("2026-08-23T13:00:00Z"),
      rating: 5,
      ...withRoute(CENTRO_STOPS, CENTRO_ROUTE),
    },
  ];
}

const PAULISTA_STOPS: DemoStop[] = [
  {
    id: "f1c2a3b4-0001-4d5e-8f60-7a8b9c0d1e01",
    name: "MASP",
    address: "Avenida Paulista, 1578 - Bela Vista",
    category: "Museu",
    latitude: -23.5614,
    longitude: -46.6559,
    durationMinutes: 120,
    notes: null,
  },
  {
    id: "f1c2a3b4-0002-4d5e-8f60-7a8b9c0d1e02",
    name: "Parque Trianon",
    address: "Rua Peixoto Gomide, 949 - Jardim Paulista",
    category: "Parque",
    latitude: -23.5623,
    longitude: -46.6573,
    durationMinutes: 30,
    notes: null,
  },
  {
    id: "f1c2a3b4-0003-4d5e-8f60-7a8b9c0d1e03",
    name: "Instituto Moreira Salles",
    address: "Avenida Paulista, 2424 - Bela Vista",
    category: "Museu",
    latitude: -23.5559,
    longitude: -46.6624,
    durationMinutes: 90,
    notes: null,
  },
  {
    id: "f1c2a3b4-0004-4d5e-8f60-7a8b9c0d1e04",
    name: "Japan House",
    address: "Avenida Paulista, 52 - Bela Vista",
    category: "Galeria",
    latitude: -23.5707,
    longitude: -46.6455,
    durationMinutes: 60,
    notes: null,
  },
  {
    id: "f1c2a3b4-0005-4d5e-8f60-7a8b9c0d1e05",
    name: "Casa das Rosas",
    address: "Avenida Paulista, 37 - Bela Vista",
    category: "Museu",
    latitude: -23.5713,
    longitude: -46.6448,
    durationMinutes: 45,
    notes: "Café no jardim.",
  },
];

const CENTRO_STOPS: DemoStop[] = [
  {
    id: "e2d3c4b5-0001-4a6f-9b70-8c9d0e1f2a01",
    name: "Pateo do Collegio",
    address: "Praça Pateo do Collegio, 2 - Centro Histórico de São Paulo",
    category: "Museu",
    latitude: -23.5479,
    longitude: -46.6327,
    durationMinutes: 45,
    notes: "Onde a cidade foi fundada, em 1554.",
  },
  {
    id: "e2d3c4b5-0002-4a6f-9b70-8c9d0e1f2a02",
    name: "Catedral da Sé",
    address: "Praça da Sé - Sé",
    category: "Igreja",
    latitude: -23.5508,
    longitude: -46.634,
    durationMinutes: 40,
    notes: null,
  },
  {
    id: "e2d3c4b5-0003-4a6f-9b70-8c9d0e1f2a03",
    name: "Theatro Municipal",
    address: "Praça Ramos de Azevedo - República",
    category: "Teatro",
    latitude: -23.5452,
    longitude: -46.6388,
    durationMinutes: 50,
    notes: null,
  },
  {
    id: "e2d3c4b5-0004-4a6f-9b70-8c9d0e1f2a04",
    name: "Mosteiro de São Bento",
    address: "Largo de São Bento - Centro Histórico de São Paulo",
    category: "Igreja",
    latitude: -23.5444,
    longitude: -46.6345,
    durationMinutes: 40,
    notes: null,
  },
  {
    id: "e2d3c4b5-0005-4a6f-9b70-8c9d0e1f2a05",
    name: "Mercado Municipal",
    address: "Rua da Cantareira, 306 - Centro Histórico de São Paulo",
    category: "Mercado",
    latitude: -23.5417,
    longitude: -46.6297,
    durationMinutes: 90,
    notes: null,
  },
];

// Valores gerados pelo motor de roteiros (POST /v1/route/summary) — ver `DemoRoute`.
const PAULISTA_ROUTE: DemoRoute = {
  legs: [
    { distanceKm: 0.23, minutes: 3 },
    { distanceKm: 1.15, minutes: 15 },
    { distanceKm: 3.1, minutes: 41 },
    { distanceKm: 0.13, minutes: 2 },
  ],
  route: { distanceKm: 4.61, travelMinutes: 61, visitMinutes: 345, totalMinutes: 406 },
};

const CENTRO_ROUTE: DemoRoute = {
  legs: [
    { distanceKm: 0.45, minutes: 8 },
    { distanceKm: 1.03, minutes: 9 },
    { distanceKm: 0.58, minutes: 8 },
    { distanceKm: 0.75, minutes: 8 },
  ],
  route: { distanceKm: 2.81, travelMinutes: 33, visitMinutes: 265, totalMinutes: 298 },
};
