/**
 * Exemplos reais (respostas capturadas do back-end rodando com o seed).
 * Reutilizados em vários endpoints para a documentação ficar consistente.
 */

export const exampleUser = {
  id: "12670cfe-04b1-45de-a8ed-5aaf9a0c928e",
  name: "Enzo Rodrigues",
  email: "enzo@triply.app",
  createdAt: "2026-10-10T00:59:36.434Z",
};

export const exampleTripRealizada = {
  id: "20b8d434-99f3-48a7-bd64-2fac54d25dd3",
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
  exchangeRateAt: "2026-10-10T00:59:36.347Z",
  tempMin: 18,
  tempMax: 33,
  coverImageUrl:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/58/Plaza_Mayor_de_Madrid_-_01.jpg/1280px-Plaza_Mayor_de_Madrid_-_01.jpg",
  coverImageSource: "externa",
  completedAt: "2025-07-25T15:00:00.000Z",
  rating: 4,
  companions: "familia",
  expenses: 16000.27,
  experience:
    "Minha viagem foi simplesmente incrível! Foram dias repletos de novas experiências, paisagens deslumbrantes e momentos inesquecíveis.",
  createdAt: "2026-10-10T00:59:36.434Z",
  updatedAt: "2026-10-10T00:59:36.434Z",
};

export const exampleTripPlanejada = {
  id: "37d4b88f-c271-42e7-b686-a60c513917f0",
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
  exchangeRateAt: "2026-10-10T00:59:36.347Z",
  tempMin: 24,
  tempMax: 32,
  coverImageUrl:
    "https://upload.wikimedia.org/wikipedia/commons/thumb/c/cb/Maya_ruins_at_Tulum_2023_-_beach.jpg/1280px-Maya_ruins_at_Tulum_2023_-_beach.jpg",
  coverImageSource: "externa",
  completedAt: null,
  rating: null,
  companions: null,
  expenses: null,
  experience: null,
  createdAt: "2026-10-10T00:59:36.434Z",
  updatedAt: "2026-10-10T00:59:36.434Z",
};

/** Viagem criada só com destino + coordenadas: o back completou moeda, clima e capa. */
export const exampleTripEnriquecida = {
  ...exampleTripPlanejada,
  id: "1a514102-a641-40ee-a3fe-b2ff307ccae2",
  destination: "Tulum, México",
  exchangeRate: 0.270836,
  exchangeRateAt: "2026-10-09T21:03:56.000Z",
  tempMin: 26.3,
  tempMax: 30.5,
  coverImageUrl:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/85/Tulum_2.jpg/1280px-Tulum_2.jpg",
  coverImageSource: "wikipedia",
};

export const exampleSearchResults = [
  {
    id: "3395458",
    name: "Maragogi",
    region: "Alagoas",
    country: "Brasil",
    countryCode: "BR",
    latitude: -9.01222,
    longitude: -35.2225,
    label: "Maragogi - Alagoas",
  },
  {
    id: "3457850",
    name: "Maragogipe",
    region: "Bahia",
    country: "Brasil",
    countryCode: "BR",
    latitude: -12.77778,
    longitude: -38.91944,
    label: "Maragogipe - Bahia",
  },
];

export const exampleInsights = {
  country: { code: "MX", name: "México", flagUrl: "https://flagcdn.com/w320/mx.png" },
  currency: {
    code: "MXN",
    name: "Peso mexicano",
    symbol: "MX$",
    rateToBRL: 0.270836,
    label: "1 MXN = R$ 0,27",
    updatedAt: "2026-10-09T21:03:56.000Z",
    source: "AwesomeAPI",
    sourceUrl: "https://docs.awesomeapi.com.br/api-de-moedas",
  },
  climate: { min: 26.3, max: 30.5, label: "≈ 26 a 31 °C", source: "historico" },
  image: {
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/85/Tulum_2.jpg/1280px-Tulum_2.jpg",
    source: "Wikipedia",
    attribution: "Popo le Chien",
    license: "CC BY-SA 3.0",
    pageUrl: "https://commons.wikimedia.org/wiki/File:Tulum_2.jpg",
  },
};

export const exampleSessionCookie =
  "triply_session=eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjY3MGNmZS0wNGIxLTQ1ZGUtYThlZC01YWFmOWEwYzkyOGUifQ.assinatura; Path=/; Max-Age=604800; HttpOnly; SameSite=lax";

/* ───────────── Micro viagens (seed da conta do Enzo, em São Paulo) ───────────── */

/** Centro de São Paulo, como devolvido pela busca de destinos (usado como centro da micro viagem). */
const saoPaulo = {
  city: "São Paulo",
  region: "São Paulo",
  country: "Brasil",
  countryCode: "BR",
  latitude: -23.5475,
  longitude: -46.63611,
};

const paulistaStops = {
  masp: {
    id: "f1c2a3b4-0001-4d5e-8f60-7a8b9c0d1e01",
    name: "MASP",
    address: "Avenida Paulista, 1578 - Bela Vista",
    category: "Museu",
    latitude: -23.5614,
    longitude: -46.6559,
    durationMinutes: 120,
    notes: null,
  },
  trianon: {
    id: "f1c2a3b4-0002-4d5e-8f60-7a8b9c0d1e02",
    name: "Parque Trianon",
    address: "Rua Peixoto Gomide, 949 - Jardim Paulista",
    category: "Parque",
    latitude: -23.5623,
    longitude: -46.6573,
    durationMinutes: 30,
    notes: null,
  },
  ims: {
    id: "f1c2a3b4-0003-4d5e-8f60-7a8b9c0d1e03",
    name: "Instituto Moreira Salles",
    address: "Avenida Paulista, 2424 - Bela Vista",
    category: "Museu",
    latitude: -23.5559,
    longitude: -46.6624,
    durationMinutes: 90,
    notes: null,
  },
  japanHouse: {
    id: "f1c2a3b4-0004-4d5e-8f60-7a8b9c0d1e04",
    name: "Japan House",
    address: "Avenida Paulista, 52 - Bela Vista",
    category: "Galeria",
    latitude: -23.5707,
    longitude: -46.6455,
    durationMinutes: 60,
    notes: null,
  },
  casaDasRosas: {
    id: "f1c2a3b4-0005-4d5e-8f60-7a8b9c0d1e05",
    name: "Casa das Rosas",
    address: "Avenida Paulista, 37 - Bela Vista",
    category: "Museu",
    latitude: -23.5713,
    longitude: -46.6448,
    durationMinutes: 45,
    notes: "Café no jardim.",
  },
};

type DemoStop = (typeof paulistaStops)[keyof typeof paulistaStops];

/** Paradas na ordem dada, com `position` e o trecho desde a anterior (`[km, min]`; a primeira não tem). */
function placeStops(stops: DemoStop[], legs: Array<[number, number]>) {
  return stops.map((stop, index) => ({
    ...stop,
    position: index,
    legDistanceKm: index === 0 ? null : legs[index - 1][0],
    legMinutes: index === 0 ? null : legs[index - 1][1],
  }));
}

/**
 * "Um dia na Paulista" (planejada, a pé), com as paradas do seed fora da melhor ordem.
 * Percurso calculado pelo motor de roteiros: Haversine × 1,3 e 4,5 km/h a pé.
 */
export const exampleMicroTripPlanejada = {
  id: "8a7f3c52-41d6-4c8e-9b2a-6e0d1f5a7c31",
  status: "planejada",
  title: "Um dia na Paulista",
  ...saoPaulo,
  date: "2027-03-13",
  mode: "a_pe",
  notes: "Começar cedo no MASP e terminar com um café perto da Casa das Rosas.",
  rating: null,
  completedAt: null,
  stops: placeStops(
    [paulistaStops.masp, paulistaStops.trianon, paulistaStops.ims, paulistaStops.japanHouse, paulistaStops.casaDasRosas],
    [[0.23, 3], [1.15, 15], [3.1, 41], [0.13, 2]],
  ),
  route: { distanceKm: 4.61, travelMinutes: 61, visitMinutes: 345, totalMinutes: 406 },
  createdAt: "2026-10-01T12:00:00.000Z",
  updatedAt: "2026-10-01T12:00:00.000Z",
};

/** A mesma micro viagem depois de `POST /optimize`: o MASP (partida) fica fixo e o percurso cai de 4,61 para 4,43 km. */
export const exampleMicroTripOtimizada = {
  ...exampleMicroTripPlanejada,
  stops: placeStops(
    [paulistaStops.masp, paulistaStops.ims, paulistaStops.trianon, paulistaStops.japanHouse, paulistaStops.casaDasRosas],
    [[1.17, 16], [1.15, 15], [1.98, 26], [0.13, 2]],
  ),
  route: { distanceKm: 4.43, travelMinutes: 59, visitMinutes: 345, totalMinutes: 404 },
  updatedAt: "2026-11-30T14:12:03.274Z",
};

/** A mesma micro viagem depois de `PATCH { mode: "bicicleta" }`: os tempos de cada trecho são recalculados (14 km/h). */
export const exampleMicroTripBicicleta = {
  ...exampleMicroTripPlanejada,
  mode: "bicicleta",
  stops: placeStops(
    [paulistaStops.masp, paulistaStops.trianon, paulistaStops.ims, paulistaStops.japanHouse, paulistaStops.casaDasRosas],
    [[0.23, 1], [1.15, 5], [3.1, 13], [0.13, 1]],
  ),
  route: { distanceKm: 4.61, travelMinutes: 20, visitMinutes: 345, totalMinutes: 365 },
  updatedAt: "2026-11-30T14:15:40.611Z",
};

/** "Centro histórico de São Paulo" (realizada, transporte público: 18 km/h + 6 min de espera por trecho). */
export const exampleMicroTripRealizada = {
  id: "d3b9e1a4-7c25-4f6b-8e10-2a4c6d8f0b57",
  status: "realizada",
  title: "Centro histórico de São Paulo",
  ...saoPaulo,
  date: "2026-08-22",
  mode: "transporte_publico",
  notes: "Sábado de sol. Almoço no Mercadão: sanduíche de mortadela e pastel de bacalhau.",
  rating: 5,
  completedAt: "2026-08-23T13:00:00.000Z",
  stops: [
    {
      id: "e2d3c4b5-0001-4a6f-9b70-8c9d0e1f2a01",
      position: 0,
      name: "Pateo do Collegio",
      address: "Praça Pateo do Collegio, 2 - Centro Histórico de São Paulo",
      category: "Museu",
      latitude: -23.5479,
      longitude: -46.6327,
      durationMinutes: 45,
      notes: "Onde a cidade foi fundada, em 1554.",
      legDistanceKm: null,
      legMinutes: null,
    },
    {
      id: "e2d3c4b5-0002-4a6f-9b70-8c9d0e1f2a02",
      position: 1,
      name: "Catedral da Sé",
      address: "Praça da Sé - Sé",
      category: "Igreja",
      latitude: -23.5508,
      longitude: -46.634,
      durationMinutes: 40,
      notes: null,
      legDistanceKm: 0.45,
      legMinutes: 8,
    },
    {
      id: "e2d3c4b5-0003-4a6f-9b70-8c9d0e1f2a03",
      position: 2,
      name: "Theatro Municipal",
      address: "Praça Ramos de Azevedo - República",
      category: "Teatro",
      latitude: -23.5452,
      longitude: -46.6388,
      durationMinutes: 50,
      notes: null,
      legDistanceKm: 1.03,
      legMinutes: 9,
    },
    {
      id: "e2d3c4b5-0004-4a6f-9b70-8c9d0e1f2a04",
      position: 3,
      name: "Mosteiro de São Bento",
      address: "Largo de São Bento - Centro Histórico de São Paulo",
      category: "Igreja",
      latitude: -23.5444,
      longitude: -46.6345,
      durationMinutes: 40,
      notes: null,
      legDistanceKm: 0.58,
      legMinutes: 8,
    },
    {
      id: "e2d3c4b5-0005-4a6f-9b70-8c9d0e1f2a05",
      position: 4,
      name: "Mercado Municipal",
      address: "Rua da Cantareira, 306 - Centro Histórico de São Paulo",
      category: "Mercado",
      latitude: -23.5417,
      longitude: -46.6297,
      durationMinutes: 90,
      notes: null,
      legDistanceKm: 0.75,
      legMinutes: 8,
    },
  ],
  route: { distanceKm: 2.81, travelMinutes: 33, visitMinutes: 265, totalMinutes: 298 },
  createdAt: "2026-10-01T12:00:00.000Z",
  updatedAt: "2026-10-01T12:00:00.000Z",
};

/** Corpo de `POST /api/micro-trips` (centro da cidade vindo de `GET /api/destinations/search`). */
export const exampleMicroTripInput = {
  title: "Domingo de bicicleta no Ibirapuera",
  ...saoPaulo,
  date: "2027-04-18",
  mode: "bicicleta",
  notes: "Alugar a bicicleta perto do portão 3.",
};

/** Micro viagem recém-criada: sem paradas e sem percurso. */
export const exampleMicroTripCriada = {
  id: "5c1e7a90-3b2d-4f68-a1c4-9e7d2b6f8a13",
  status: "planejada",
  ...exampleMicroTripInput,
  rating: null,
  completedAt: null,
  stops: [],
  route: null,
  createdAt: "2026-11-30T14:02:11.518Z",
  updatedAt: "2026-11-30T14:02:11.518Z",
};

/** Corpo de `PUT /api/micro-trips/{id}/stops` — as paradas na ordem de visita. */
export const exampleMicroTripStopsInput = {
  stops: [
    {
      name: "MASP",
      address: "Avenida Paulista, 1578 - Bela Vista",
      category: "Museu",
      latitude: -23.5614,
      longitude: -46.6559,
      durationMinutes: 90,
    },
    {
      name: "Japan House",
      address: "Avenida Paulista, 52 - Bela Vista",
      category: "Galeria",
      latitude: -23.5707,
      longitude: -46.6455,
      durationMinutes: 45,
    },
    {
      name: "Parque Ibirapuera",
      address: "Vila Mariana",
      category: "Parque",
      latitude: -23.5874,
      longitude: -46.6576,
      durationMinutes: 120,
      notes: "Volta no lago e piquenique.",
    },
  ],
};

const savedStopIds = [
  "0b6c2f1e-9a4d-4e37-8c15-6d2a7f9e4b01",
  "7e9a3c5d-1f2b-4a6e-9d80-3c4b5a6f7e02",
  "c4d8e2f6-5a1b-4c3d-8e9f-0a1b2c3d4e03",
];
const savedLegs: Array<[number, number] | null> = [null, [1.93, 8], [2.9, 12]];

/** Resposta do `PUT .../stops`: paradas com ids novos e o percurso de bicicleta (14 km/h). */
export const exampleMicroTripComParadas = {
  ...exampleMicroTripCriada,
  stops: exampleMicroTripStopsInput.stops.map((stop, index) => ({
    id: savedStopIds[index],
    position: index,
    notes: null,
    ...stop,
    legDistanceKm: savedLegs[index]?.[0] ?? null,
    legMinutes: savedLegs[index]?.[1] ?? null,
  })),
  route: { distanceKm: 4.83, travelMinutes: 20, visitMinutes: 255, totalMinutes: 275 },
  updatedAt: "2026-11-30T14:05:47.902Z",
};

/** Resultado real do Photon (OpenStreetMap) para "MASP", já no formato `PlaceResult`. */
export const examplePlaceResults = [
  {
    id: "N4337375691",
    name: "Museu de Arte de São Paulo Assis Chateaubriand",
    address: "Avenida Paulista, 1578 - Bela Vista",
    category: "Museu",
    latitude: -23.5613991,
    longitude: -46.6558819,
  },
];
