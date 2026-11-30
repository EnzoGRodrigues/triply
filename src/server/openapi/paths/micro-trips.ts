import {
  exampleMicroTripBicicleta,
  exampleMicroTripComParadas,
  exampleMicroTripCriada,
  exampleMicroTripInput,
  exampleMicroTripOtimizada,
  exampleMicroTripPlanejada,
  exampleMicroTripRealizada,
  exampleMicroTripStopsInput,
  examplePlaceResults,
} from "../examples";
import { errorResponse, responseRef } from "../responses";
import { ref, type JsonObject } from "../types";

const TAG = "Micro viagens";
const VALIDATION_MESSAGE = "Dados inválidos. Revise os campos informados.";
const ENGINE_DOWN =
  "O motor de roteiros não respondeu. Se ele estava parado, pode levar até 1 minuto para acordar: tente de novo em instantes.";

const microTripId = {
  name: "id",
  in: "path",
  required: true,
  description: "Id (UUID) da micro viagem. Micro viagem de outro usuário ou id malformado → `404`.",
  schema: { type: "string", format: "uuid" },
  example: "8a7f3c52-41d6-4c8e-9b2a-6e0d1f5a7c31",
};

const json = (schemaName: string, example?: unknown): JsonObject => ({
  "application/json": { schema: ref(schemaName), ...(example !== undefined ? { example } : {}) },
});

const queryParam = (
  name: string,
  description: string,
  schema: JsonObject,
  example: unknown,
  required = false,
): JsonObject => ({ name, in: "query", required, description, schema, example });

const notFound = errorResponse(
  "Micro viagem inexistente, id malformado **ou de outro usuário** (a API nunca revela que ela existe).",
  { microViagem: { summary: "Micro viagem", code: "NOT_FOUND", message: "Micro viagem não encontrada." } },
);

const engineDown = (description: string) =>
  errorResponse(description, {
    motorFora: { summary: "Motor de roteiros fora do ar ou acordando", code: "EXTERNAL_API_ERROR", message: ENGINE_DOWN },
  });

const engineNote =
  "\n\n**Motor de roteiros:** distâncias e tempos vêm do serviço Java `triply-roteiros` (chamado servidor a servidor via `ROTEIROS_URL`; o front nunca fala com ele). No plano gratuito do Render ele \"dorme\" depois de ~15 min sem uso e leva perto de 1 minuto para acordar.";

const wakeNote =
  "\n\nDepois de responder, a rota dispara um `GET /health` no motor de roteiros (com `after()`), para ele já estar acordado quando a pessoa buscar lugares ou salvar paradas.";

export const microTripPaths: Record<string, JsonObject> = {
  "/api/micro-trips": {
    get: {
      tags: [TAG],
      operationId: "listMicroTrips",
      summary: "Listar micro viagens",
      description:
        "Lista as micro viagens **do usuário logado**, cada uma com as paradas em ordem e o percurso. Ordenação: planejadas primeiro (data mais próxima antes, sem data no fim), depois realizadas (concluídas mais recentemente primeiro); empate → criada mais recentemente primeiro." +
        wakeNote,
      parameters: [
        {
          name: "status",
          in: "query",
          required: false,
          description: "Filtra por status.",
          schema: ref("TripStatus"),
          example: "planejada",
        },
      ],
      responses: {
        "200": {
          description: "Lista de micro viagens.",
          content: json("MicroTripListResponse", { microTrips: [exampleMicroTripPlanejada, exampleMicroTripRealizada] }),
        },
        "400": errorResponse("Status inválido.", {
          status: {
            summary: "Status inválido",
            code: "VALIDATION_ERROR",
            message: VALIDATION_MESSAGE,
            fields: { status: "Status inválido. Use planejada ou realizada." },
          },
        }),
        "401": responseRef("Unauthorized"),
        "500": responseRef("InternalError"),
      },
    },
    post: {
      tags: [TAG],
      operationId: "createMicroTrip",
      summary: "Criar micro viagem planejada",
      description:
        "Cria uma micro viagem com `status = planejada`, **sem paradas** (`stops: []`, `route: null`). As paradas são enviadas depois, por `PUT /api/micro-trips/{id}/stops`. `latitude`/`longitude` são o **centro da cidade** — o front usa as coordenadas de `GET /api/destinations/search`." +
        wakeNote,
      requestBody: {
        required: true,
        content: {
          "application/json": {
            schema: ref("MicroTripInput"),
            examples: {
              completo: { summary: "Passeio de bicicleta em São Paulo", value: exampleMicroTripInput },
              minimo: {
                summary: "Só o obrigatório (modo padrão: a pé)",
                value: { title: "Centro histórico", city: "São Paulo", latitude: -23.5475, longitude: -46.63611 },
              },
            },
          },
        },
      },
      responses: {
        "201": { description: "Micro viagem criada.", content: json("MicroTripResponse", { microTrip: exampleMicroTripCriada }) },
        "400": errorResponse("Dados inválidos.", {
          obrigatorios: {
            summary: "Título e coordenadas ausentes",
            code: "VALIDATION_ERROR",
            message: VALIDATION_MESSAGE,
            fields: {
              title: "Informe o título.",
              latitude: "A latitude deve ser um número.",
              longitude: "A longitude deve ser um número.",
            },
          },
          modo: {
            summary: "Modo inválido",
            code: "VALIDATION_ERROR",
            message: VALIDATION_MESSAGE,
            fields: { mode: "Modo inválido. Use a_pe, bicicleta, transporte_publico ou carro." },
          },
        }),
        "401": responseRef("Unauthorized"),
        "500": responseRef("InternalError"),
      },
    },
  },

  "/api/micro-trips/{id}": {
    parameters: [microTripId],
    get: {
      tags: [TAG],
      operationId: "getMicroTrip",
      summary: "Detalhar micro viagem",
      description: "A micro viagem com as paradas em ordem e o resumo do percurso." + wakeNote,
      responses: {
        "200": { description: "A micro viagem.", content: json("MicroTripResponse", { microTrip: exampleMicroTripPlanejada }) },
        "401": responseRef("Unauthorized"),
        "404": notFound,
        "500": responseRef("InternalError"),
      },
    },
    patch: {
      tags: [TAG],
      operationId: "updateMicroTrip",
      summary: "Editar micro viagem (parcial)",
      description:
        "Atualiza qualquer subconjunto dos dados (não mexe nas paradas). Campo omitido = mantém; `null` = limpa.\n\n" +
        "- `status: \"realizada\"` marca como realizada e preenche `completedAt` (quem já era realizada mantém a data original).\n" +
        "- `status: \"planejada\"` volta a micro viagem para planejada e **limpa** `completedAt` e `rating`.\n" +
        "- `rating` só vale para micro viagens realizadas (ou enviado junto com `status: \"realizada\"`); numa planejada → `400`.\n" +
        "- Mudar o `mode` recalcula os tempos de cada trecho no motor de roteiros (se houver ao menos 2 paradas). Com o motor fora do ar, a mudança é salva e o percurso fica `null`." +
        engineNote,
      requestBody: {
        required: true,
        content: {
          "application/json": {
            schema: ref("MicroTripUpdateInput"),
            examples: {
              concluir: { summary: "Marcar como realizada e avaliar", value: { status: "realizada", rating: 5 } },
              modo: { summary: "Trocar o modo (o percurso é recalculado)", value: { mode: "bicicleta" } },
              reabrir: { summary: "Voltar para planejada (limpa conclusão e avaliação)", value: { status: "planejada" } },
              dados: { summary: "Mudar título e data", value: { title: "Sábado na Paulista", date: "2027-03-20" } },
            },
          },
        },
      },
      responses: {
        "200": {
          description: "Micro viagem atualizada.",
          content: {
            "application/json": {
              schema: ref("MicroTripResponse"),
              examples: {
                modo: {
                  summary: "Depois de trocar para bicicleta: mesma distância, tempos menores",
                  value: { microTrip: exampleMicroTripBicicleta },
                },
                concluida: {
                  summary: "Depois de marcar como realizada",
                  value: {
                    microTrip: {
                      ...exampleMicroTripPlanejada,
                      status: "realizada",
                      rating: 5,
                      completedAt: "2027-03-13T21:40:12.087Z",
                      updatedAt: "2027-03-13T21:40:12.087Z",
                    },
                  },
                },
              },
            },
          },
        },
        "400": errorResponse("Dados inválidos.", {
          avaliarPlanejada: {
            summary: "Avaliação em micro viagem planejada",
            code: "VALIDATION_ERROR",
            message: "Marque a micro viagem como realizada para avaliar.",
            fields: { rating: "Só é possível avaliar micro viagens realizadas." },
          },
          nota: {
            summary: "Avaliação fora de 1 a 5",
            code: "VALIDATION_ERROR",
            message: VALIDATION_MESSAGE,
            fields: { rating: "A avaliação deve ser de 1 a 5 estrelas." },
          },
        }),
        "401": responseRef("Unauthorized"),
        "404": notFound,
        "500": responseRef("InternalError"),
      },
    },
    delete: {
      tags: [TAG],
      operationId: "deleteMicroTrip",
      summary: "Excluir micro viagem",
      description: "Exclui a micro viagem e as suas paradas.",
      responses: {
        "204": { description: "Micro viagem excluída." },
        "401": responseRef("Unauthorized"),
        "404": notFound,
        "500": responseRef("InternalError"),
      },
    },
  },

  "/api/micro-trips/{id}/stops": {
    parameters: [microTripId],
    put: {
      tags: [TAG],
      operationId: "replaceMicroTripStops",
      summary: "Salvar as paradas (na ordem enviada)",
      description:
        "**Substitui** todas as paradas pela lista enviada (de 0 a 25), na ordem de visita, e recalcula o percurso no motor de roteiros. Cada parada salva ganha um id novo; `durationMinutes` omitido vale 60.\n\n" +
        "- Com menos de 2 paradas não há percurso (`route: null`).\n" +
        "- **Motor fora do ar:** as paradas são salvas mesmo assim, sem trechos (`legDistanceKm`/`legMinutes` `null`) e com `route: null` — a resposta continua `200`. O percurso volta a aparecer na próxima vez que as paradas forem salvas com o motor no ar." +
        engineNote,
      requestBody: {
        required: true,
        content: { "application/json": { schema: ref("MicroTripStopsInput"), example: exampleMicroTripStopsInput } },
      },
      responses: {
        "200": {
          description: "Micro viagem com as novas paradas e o percurso.",
          content: {
            "application/json": {
              schema: ref("MicroTripResponse"),
              examples: {
                comPercurso: {
                  summary: "Motor no ar: trechos e percurso calculados",
                  value: { microTrip: exampleMicroTripComParadas },
                },
                semPercurso: {
                  summary: "Motor fora do ar: paradas salvas, sem percurso",
                  value: {
                    microTrip: {
                      ...exampleMicroTripComParadas,
                      stops: exampleMicroTripComParadas.stops.map((stop) => ({
                        ...stop,
                        legDistanceKm: null,
                        legMinutes: null,
                      })),
                      route: null,
                    },
                  },
                },
              },
            },
          },
        },
        "400": errorResponse("Lista ou parada inválida.", {
          muitas: {
            summary: "Mais de 25 paradas",
            code: "VALIDATION_ERROR",
            message: VALIDATION_MESSAGE,
            fields: { stops: "O roteiro pode ter no máximo 25 paradas." },
          },
          parada: {
            summary: "Parada sem nome e tempo fora do limite",
            code: "VALIDATION_ERROR",
            message: VALIDATION_MESSAGE,
            fields: {
              "stops.1.name": "Informe o nome da parada.",
              "stops.1.durationMinutes": "O tempo na parada deve ser de 0 a 720 minutos.",
            },
          },
        }),
        "401": responseRef("Unauthorized"),
        "404": notFound,
        "500": responseRef("InternalError"),
      },
    },
  },

  "/api/micro-trips/{id}/optimize": {
    parameters: [microTripId],
    post: {
      tags: [TAG],
      operationId: "optimizeMicroTrip",
      summary: "Otimizar a ordem das paradas",
      description:
        "Reordena as paradas salvas para o **menor percurso** e grava a nova ordem com o percurso recalculado. A **primeira parada fica fixa** (é o ponto de partida); as demais podem mudar de lugar e o roteiro não volta ao início. Os ids das paradas são mantidos.\n\n" +
        "Algoritmo (no motor de roteiros): **vizinho mais próximo** a partir da primeira parada e depois **2-opt** até não haver melhora. O custo é a distância, não o tempo, e o resultado nunca é pior que a ordem atual.\n\n" +
        "Sem corpo. Exige ao menos 3 paradas (com 2, só há uma ordem possível). Ao contrário de salvar paradas, aqui o motor é indispensável: fora do ar → `502` e nada muda." +
        engineNote,
      responses: {
        "200": {
          description: "Micro viagem com a nova ordem (no exemplo, o percurso caiu de 4,61 para 4,43 km).",
          content: json("MicroTripResponse", { microTrip: exampleMicroTripOtimizada }),
        },
        "400": errorResponse("Menos de 3 paradas.", {
          poucasParadas: {
            summary: "Menos de 3 paradas",
            code: "VALIDATION_ERROR",
            message: "Adicione ao menos 3 paradas para otimizar o roteiro.",
            fields: { stops: "Adicione ao menos 3 paradas para otimizar o roteiro." },
          },
        }),
        "401": responseRef("Unauthorized"),
        "404": notFound,
        "500": responseRef("InternalError"),
        "502": engineDown("Motor de roteiros fora do ar, lento demais (prazo de 25 s) ou com resposta inválida. As paradas não mudam."),
      },
    },
  },

  "/api/places": {
    get: {
      tags: [TAG],
      operationId: "searchPlaces",
      summary: "Buscar lugares perto da cidade",
      description:
        "Busca pontos de interesse (museus, parques, restaurantes...) para adicionar como parada. Até 8 resultados, **restritos a uma caixa de ±0,35° (~35 km) em volta** de `lat`/`lon` (o centro da cidade da micro viagem), com prioridade para os mais próximos.\n\n" +
        "Quem busca é o motor de roteiros (Java), que consulta a API **Photon** (komoot, dados © OpenStreetMap, ODbL), traduz a categoria para pt-BR, monta o endereço e guarda o resultado em cache por 10 minutos. Lugares sem nome ou sem coordenadas são descartados.\n\n" +
        "Se o motor ou o Photon estiverem fora do ar a resposta é `502` (uma lista vazia seria enganosa).",
      parameters: [
        queryParam("q", "Texto da busca (2 a 100 caracteres).", { type: "string", minLength: 2, maxLength: 100 }, "MASP", true),
        queryParam("lat", "Latitude do centro da busca (centro da cidade).", { type: "number", minimum: -90, maximum: 90 }, -23.5475, true),
        queryParam("lon", "Longitude do centro da busca.", { type: "number", minimum: -180, maximum: 180 }, -46.63611, true),
      ],
      responses: {
        "200": {
          description: "Lugares encontrados (lista vazia se nada casar).",
          content: json("PlaceSearchResponse", { results: examplePlaceResults }),
        },
        "400": errorResponse("Parâmetros inválidos.", {
          curto: {
            summary: "Busca curta",
            code: "VALIDATION_ERROR",
            message: VALIDATION_MESSAGE,
            fields: { q: "Digite ao menos 2 caracteres." },
          },
          semCentro: {
            summary: "Sem lat/lon",
            code: "VALIDATION_ERROR",
            message: VALIDATION_MESSAGE,
            fields: { lat: "Informe a latitude (lat).", lon: "Informe a longitude (lon)." },
          },
        }),
        "401": responseRef("Unauthorized"),
        "500": responseRef("InternalError"),
        "502": engineDown("Motor de roteiros ou Photon fora do ar (prazo de 12 s)."),
      },
    },
  },
};
