import { z } from "@/server/http/zod";

/** Texto vazio/só espaços vira `null`. */
export const blankToNull = (value: unknown) =>
  typeof value === "string" && value.trim() === "" ? null : value;

/** Texto opcional e anulável, com `trim` e limite de tamanho. */
export function nullableText(label: string, max: number) {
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
