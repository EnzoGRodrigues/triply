import { isRealCalendarDate } from "@/server/http/dates";
import { z } from "@/server/http/zod";

/* ───────────── blocos reutilizáveis ───────────── */

/** Texto vazio/só espaços vira `null`. */
const blankToNull = (value: unknown) =>
  typeof value === "string" && value.trim() === "" ? null : value;

/** Parâmetro de query ausente ou vazio vira `undefined`. */
const blankToUndefined = (value: unknown) =>
  typeof value === "string" && value.trim() === "" ? undefined : value;

function requiredText(label: string, max: number) {
  return z
    .string({ error: `Informe ${label}.` })
    .trim()
    .min(1, `Informe ${label}.`)
    .max(max, `Deve ter no máximo ${max} caracteres.`);
}

/** Texto opcional e anulável, com `trim` e limite de tamanho. */
function nullableText(label: string, max: number) {
  return z
    .preprocess(
      blankToNull,
      z
        .string({ error: `${label} deve ser um texto.` })
        .trim()
        .max(max, `${label} deve ter no máximo ${max} caracteres.`)
        .nullable(),
    )
    .optional();
}

function coordinate(label: string, limit: number) {
  return z
    .number({ error: `${label} deve ser um número.` })
    .min(-limit, `${label} deve estar entre -${limit} e ${limit}.`)
    .max(limit, `${label} deve estar entre -${limit} e ${limit}.`);
}

const modeEnum = z.enum(["a_pe", "bicicleta", "transporte_publico", "carro"], {
  error: "Modo inválido. Use a_pe, bicicleta, transporte_publico ou carro.",
});

const statusEnum = z.enum(["planejada", "realizada"], {
  error: "Status inválido. Use planejada ou realizada.",
});

/* ───────────── micro viagem ───────────── */

const microTripFields = {
  region: nullableText("A região", 120),
  country: nullableText("O país", 120),
  countryCode: z
    .preprocess(
      (value) => blankToNull(typeof value === "string" ? value.trim().toUpperCase() : value),
      z
        .string({ error: "O código do país deve ser um texto." })
        .regex(/^[A-Z]{2}$/, "O código do país deve ter 2 letras (ex.: BR).")
        .nullable(),
    )
    .optional(),
  date: z
    .preprocess(
      blankToNull,
      z
        .string({ error: "A data deve estar no formato AAAA-MM-DD." })
        .regex(/^\d{4}-\d{2}-\d{2}$/, "A data deve estar no formato AAAA-MM-DD.")
        .refine(isRealCalendarDate, "A data não é válida.")
        .nullable(),
    )
    .optional(),
  mode: modeEnum.optional(),
  notes: nullableText("As observações", 2000),
};

/** POST /api/micro-trips */
export const microTripInputSchema = z.object({
  title: requiredText("o título", 120),
  city: requiredText("a cidade", 120),
  latitude: coordinate("A latitude", 90),
  longitude: coordinate("A longitude", 180),
  ...microTripFields,
});

/** PATCH /api/micro-trips/{id} — qualquer subconjunto. */
export const microTripUpdateSchema = z.object({
  title: requiredText("o título", 120).optional(),
  city: requiredText("a cidade", 120).optional(),
  latitude: coordinate("A latitude", 90).optional(),
  longitude: coordinate("A longitude", 180).optional(),
  ...microTripFields,
  status: statusEnum.optional(),
  rating: z
    .number({ error: "A avaliação deve ser um número." })
    .int("A avaliação deve ser um número inteiro de 1 a 5.")
    .min(1, "A avaliação deve ser de 1 a 5 estrelas.")
    .max(5, "A avaliação deve ser de 1 a 5 estrelas.")
    .nullable()
    .optional(),
});

/* ───────────── paradas ───────────── */

export const MAX_STOPS = 25;
export const DEFAULT_STOP_MINUTES = 60;

const stopSchema = z.object({
  name: requiredText("o nome da parada", 160),
  address: nullableText("O endereço", 300),
  category: nullableText("A categoria", 60),
  latitude: coordinate("A latitude", 90),
  longitude: coordinate("A longitude", 180),
  durationMinutes: z
    .number({ error: "O tempo na parada deve ser um número." })
    .int("O tempo na parada deve ser em minutos inteiros.")
    .min(0, "O tempo na parada deve ser de 0 a 720 minutos.")
    .max(720, "O tempo na parada deve ser de 0 a 720 minutos.")
    .optional(),
  notes: nullableText("As observações da parada", 500),
});

/** PUT /api/micro-trips/{id}/stops */
export const microTripStopsSchema = z.object({
  stops: z
    .array(stopSchema, { error: "Informe a lista de paradas." })
    .max(MAX_STOPS, `O roteiro pode ter no máximo ${MAX_STOPS} paradas.`),
});

/* ───────────── consultas ───────────── */

/** GET /api/micro-trips?status= */
export const microTripListQuerySchema = z.object({ status: statusEnum.optional() });

/** GET /api/places?q=&lat=&lon= */
export const placeSearchSchema = z.object({
  q: z
    .string({ error: "Informe o texto da busca (q)." })
    .trim()
    .min(2, "Digite ao menos 2 caracteres.")
    .max(100, "A busca deve ter no máximo 100 caracteres."),
  lat: z.preprocess(
    blankToUndefined,
    z.coerce
      .number({ error: "Informe a latitude (lat)." })
      .min(-90, "A latitude deve estar entre -90 e 90.")
      .max(90, "A latitude deve estar entre -90 e 90."),
  ),
  lon: z.preprocess(
    blankToUndefined,
    z.coerce
      .number({ error: "Informe a longitude (lon)." })
      .min(-180, "A longitude deve estar entre -180 e 180.")
      .max(180, "A longitude deve estar entre -180 e 180."),
  ),
});

export type MicroTripInputData = z.infer<typeof microTripInputSchema>;
export type MicroTripUpdateData = z.infer<typeof microTripUpdateSchema>;
export type MicroTripStopsData = z.infer<typeof microTripStopsSchema>;
