# Triply — Documentação da API

API REST/JSON do Triply (Next.js 16 · route handlers em `src/app/api`). O contrato de tipos (front ↔ back) está em [`src/types/api.ts`](../src/types/api.ts); este documento descreve cada endpoint com exemplos reais.

> **Documentação interativa (OpenAPI 3.1):** com o app rodando, abra **`/api-docs`** (interface com "Try it", usa o cookie da sessão da mesma origem). A especificação em JSON está em **`GET /api/openapi.json`** (pública; importável no Postman/Insomnia). Ela é conferida contra as rotas e os schemas zod com `npm run docs:check`.

- [Convenções](#convenções)
- [Autenticação](#autenticação) — `register`, `login`, `logout`, `me`
- [Perfil](#perfil)
- [Viagens](#viagens) — CRUD, `complete`, `cover`
- [Micro viagens](#micro-viagens) — CRUD, `stops`, `optimize` · [Lugares](#get-apiplacesqlatlon) — `places`
- [Destinos (APIs externas)](#destinos-apis-externas) — `search`, `insights`
- [Enriquecimento automático](#enriquecimento-automático-de-viagens)
- [APIs externas consumidas](#apis-externas-consumidas)
- [Serviço Java (`triply-roteiros`)](#serviço-java-triply-roteiros) — contrato interno `/v1/*`
- [Variáveis de ambiente](#variáveis-de-ambiente)
- [Como testar](#como-testar)

---

## Banco de dados

A API não depende do banco usado: os serviços falam só com repositórios (`src/db`), e a variável `DB_DRIVER` escolhe a implementação — **as respostas são idênticas nos dois modos**.

| `DB_DRIVER` | Banco | Observações |
|---|---|---|
| `postgres` | **PostgreSQL + Drizzle** — o de **produção** (Neon) | Exige `DATABASE_URL`; tabelas criadas com `npm run db:migrate` (migrações em `drizzle/`, a última é `0002_micro_trips.sql`), dados de demonstração com `npm run db:seed`. Os dados persistem entre deploys e instâncias. |
| `memory` (padrão, quando ausente) | **Em memória** — padrão para rodar localmente | Não exige `DATABASE_URL`. Nasce com as 6 contas demo, cada uma com as suas 7 viagens e 2 micro viagens (ids fixos). Os dados voltam ao estado inicial quando o servidor reinicia — e, se alguém rodar a Vercel neste modo, também a cada novo deploy, *cold start* ou outra instância. |

Ao subir, o log indica o modo ativo: `[db] banco em memória — os dados voltam ao estado inicial quando o servidor reinicia` ou `[db] PostgreSQL (...) — os dados são persistentes`.

Comportamento comum aos dois: ordenação das listas, viagem de outro usuário → `404`, e-mail único (normalizado), `updatedAt` atualizado em toda alteração, capas enviadas guardadas como bytes e servidas com o mesmo `Content-Type`, e o mesmo limite de tentativas de login.

## Convenções

| Item | Regra |
|---|---|
| Base URL | `http://localhost:3000` (dev) · domínio da Vercel (produção) |
| Formato | JSON, UTF-8. Métodos de escrita **exigem** `Content-Type: application/json` (outro tipo → `400`) |
| Autenticação | Cookie `triply_session` (JWT HS256, 7 dias, `httpOnly`, `sameSite=lax`, `secure` em produção). Obtido em `register`/`login`. |
| Datas de calendário | `"YYYY-MM-DD"` (ida/volta) |
| Timestamps | ISO 8601 UTC (`"2026-10-10T00:59:36.434Z"`) |
| Números | Sempre `number` no JSON (inclusive os `NUMERIC` do Postgres — o banco em memória arredonda do mesmo jeito: cotação 6 casas, temperaturas 1, gastos 2); valores monetários em **reais (BRL)** |
| Idioma | Mensagens de erro em português do Brasil, prontas para exibir |
| Cache | Respostas de dados do usuário saem com `Cache-Control: private, no-store` |

### Formato de erro (`ApiError`)

Todo erro tem o mesmo formato, com o status HTTP correspondente:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Dados inválidos. Revise os campos informados.",
    "fields": { "email": "Informe um e-mail válido." }
  }
}
```

`fields` só aparece nos erros de validação (chave = nome do campo do body/query; itens de lista usam `trips.0.id`).

| `code` | HTTP | Quando |
|---|---|---|
| `VALIDATION_ERROR` | 400 | Body/query inválido (inclui JSON malformado, corpo vazio ou grande demais) |
| `UNAUTHORIZED` | 401 | Sem sessão, sessão inválida/expirada ou usuário inexistente (nos dois últimos casos a resposta também **expira o cookie** `triply_session`) |
| `INVALID_CREDENTIALS` | 401 | E-mail ou senha incorretos no login |
| `FORBIDDEN` | 403 | Em métodos de escrita, o cabeçalho `Origin` enviado pelo navegador não é o host da aplicação (proteção contra CSRF) |
| `NOT_FOUND` | 404 | Recurso inexistente **ou de outro usuário** (nunca revelamos que existe) |
| `EMAIL_IN_USE` | 409 | E-mail já cadastrado |
| `TOO_MANY_REQUESTS` | 429 | Muitas tentativas de login falhas (vem com `Retry-After`) |
| `EXTERNAL_API_ERROR` | 502 | Serviço externo essencial fora do ar: geocodificação em `destinations/search`; motor de roteiros (ou o Photon, atrás dele) em `places` e `micro-trips/{id}/optimize` |
| `INTERNAL_ERROR` | 500 | Erro inesperado (detalhes só no log do servidor) |

### Segurança

- Senhas com **bcrypt** (custo 10); `password_hash` nunca sai em nenhuma resposta.
- E-mail sempre normalizado (`trim` + minúsculas) — `Enzo@Triply.app` e `enzo@triply.app` são a mesma conta.
- Login não revela qual dos dois estava errado (e gasta o mesmo tempo para e-mail inexistente).
- Toda consulta de viagem e de micro viagem filtra por `user_id` da sessão: registro de outro usuário responde **404**.
- Páginas protegidas são barradas em `src/proxy.ts`; a API faz a própria checagem (401 em JSON). Se o cookie trouxer um JWT válido de um usuário que não existe mais (ex.: depois de um novo seed) ou um token inválido/expirado, o 401 já vem com `Set-Cookie: triply_session=; Max-Age=0`, o que evita o ciclo `/login` → `/perfil` → 401.
- **Limite de tentativas de login:** mais de **10 falhas em 15 minutos** para o mesmo e-mail a partir do mesmo IP (ou 30 para o mesmo IP, em qualquer e-mail, ou 30 para o mesmo e-mail, de qualquer IP) bloqueiam o login com `429 TOO_MANY_REQUESTS` e `Retry-After` — inclusive com a senha certa, até o tempo acabar. O estado fica no repositório de tentativas: no **Postgres** (tabela `login_attempts`) vale para todas as instâncias, então funciona em *serverless*; no **banco em memória** vale só para a instância e some ao reiniciar. Em ambos, e-mail e IP são guardados só como HMAC e as entradas antigas (> 24 h) são apagadas.
- **CSRF:** além do `SameSite=Lax` do cookie, métodos de escrita exigem `Content-Type: application/json` e, quando o navegador manda `Origin`, ele deve coincidir com o host (`403 FORBIDDEN` caso contrário). Requisições sem `Origin` (curl, servidor a servidor) não são afetadas.
- **Cabeçalhos de segurança** em todas as respostas (`next.config.ts`): `X-Frame-Options: DENY` e `Content-Security-Policy: frame-ancestors 'none'` (anti-clickjacking), `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` restritiva; `X-Powered-By` removido.
- O parâmetro `?next=` que o proxy coloca em `/login` só contém caminhos internos (`/x`); valores forjados (`//host`, URL absoluta) são removidos antes de a página carregar. O helper `safeNextPath` (`src/server/auth/next-path.ts`) pode ser reutilizado pelo front.

---

## Autenticação

Nos exemplos, `-c cookies.txt` guarda o cookie de sessão e `-b cookies.txt` o envia.

### `POST /api/auth/register`

Cria a conta e já abre a sessão.

| Campo | Regra |
|---|---|
| `name` | 2–100 caracteres |
| `email` | e-mail válido (normalizado) |
| `password` | 6–72 caracteres |
| `confirmPassword` | igual a `password` |

```bash
curl -i -c cookies.txt -X POST http://localhost:3000/api/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"name":"Usuário Teste","email":"teste@triply.app","password":"123456","confirmPassword":"123456"}'
```

`201 Created` + `Set-Cookie: triply_session=…`

```json
{ "user": { "id": "faa822f4-d828-4afd-810e-e8aad00916d8", "name": "Usuário Teste", "email": "teste@triply.app", "createdAt": "2026-10-10T00:59:55.817Z" } }
```

Erros: `400 VALIDATION_ERROR` (ex.: `fields.confirmPassword = "As senhas não coincidem."`) · `409 EMAIL_IN_USE`:

```json
{ "error": { "code": "EMAIL_IN_USE", "message": "Este e-mail já está cadastrado. Tente entrar na sua conta.", "fields": { "email": "Este e-mail já está cadastrado." } } }
```

### `POST /api/auth/login`

```bash
curl -i -c cookies.txt -X POST http://localhost:3000/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"enzo@triply.app","password":"triply123"}'
```

`200 OK` + cookie → `{ "user": { … } }` (mesmo formato do register).
Erros: `400 VALIDATION_ERROR` · `401 INVALID_CREDENTIALS` (`"E-mail ou senha incorretos."`) · `429 TOO_MANY_REQUESTS` depois de 10 falhas em 15 minutos:

```json
{ "error": { "code": "TOO_MANY_REQUESTS", "message": "Muitas tentativas de login. Tente novamente em 15 minutos." } }
```

(a resposta traz `Retry-After: 900`, em segundos).

### `POST /api/auth/logout`

```bash
curl -i -b cookies.txt -c cookies.txt -X POST http://localhost:3000/api/auth/logout
```

`204 No Content` e o cookie é expirado (`Max-Age=0`). Idempotente (funciona mesmo sem sessão).

### `GET /api/auth/me`

```bash
curl -b cookies.txt http://localhost:3000/api/auth/me
```

`200 OK` → `{ "user": { "id": "…", "name": "Enzo Rodrigues", "email": "enzo@triply.app", "createdAt": "…" } }`
Sem sessão: `401 UNAUTHORIZED` (`"Faça login para continuar."`).

---

## Perfil

### `GET /api/profile`

Usuário + estatísticas. `cities` = cidades distintas (`lower(coalesce(city, destination))`) e `countries` = países distintos (`countryCode`) entre as viagens **realizadas**.

```bash
curl -b cookies.txt http://localhost:3000/api/profile
```

```json
{
  "user": { "id": "12670cfe-04b1-45de-a8ed-5aaf9a0c928e", "name": "Enzo Rodrigues", "email": "enzo@triply.app", "createdAt": "2026-10-10T00:59:36.434Z" },
  "stats": { "cities": 2, "countries": 2, "completedTrips": 2, "plannedTrips": 5 }
}
```

---

## Viagens

Todas exigem sessão (`401` sem ela). Uma única entidade `trip` com `status`: `planejada` → `realizada`.

Objeto `Trip` (exemplo — viagem realizada do seed):

```json
{
  "id": "20b8d434-99f3-48a7-bd64-2fac54d25dd3",
  "status": "realizada",
  "destination": "Espanha",
  "city": "Madrid", "region": "Comunidade de Madri", "country": "Espanha", "countryCode": "ES",
  "latitude": 40.4165, "longitude": -3.70256,
  "startDate": "2025-07-05", "endDate": "2025-07-19",
  "accommodation": "Madrid Downtown Hostel",
  "activities": "Museu Nacional Centro de Arte Reina Sofía",
  "transport": "aviao",
  "currencyCode": "EUR", "exchangeRate": 6.27, "exchangeRateAt": "2026-10-10T00:59:36.347Z",
  "tempMin": 18, "tempMax": 33,
  "coverImageUrl": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/58/Plaza_Mayor_de_Madrid_-_01.jpg/1280px-Plaza_Mayor_de_Madrid_-_01.jpg",
  "coverImageSource": "externa",
  "completedAt": "2025-07-25T15:00:00.000Z",
  "rating": 4, "companions": "familia", "expenses": 16000.27,
  "experience": "Minha viagem foi simplesmente incrível! …",
  "createdAt": "2026-10-10T00:59:36.434Z", "updatedAt": "2026-10-10T00:59:36.434Z"
}
```

`coverImageUrl` **nunca** é data URL: é a URL https externa ou `"/api/trips/{id}/cover?v=<updatedAt em ms>"` para imagens enviadas por upload.

### `GET /api/trips?status=planejada|realizada`

Lista as viagens do usuário. Ordenação: **planejadas** por `startDate` crescente (sem data no fim); **realizadas** por `completedAt` decrescente. Sem `status`, vêm as planejadas primeiro e depois as realizadas.

```bash
curl -b cookies.txt 'http://localhost:3000/api/trips?status=planejada'
```

`200 OK` → `{ "trips": [ Trip, … ] }`. Status inválido: `400` com `fields.status`.

### `POST /api/trips`

Cria uma viagem **planejada**. Só `destination` é obrigatório.

| Campo | Regra |
|---|---|
| `destination` | 1–160 caracteres (obrigatório) |
| `city`, `region`, `country` | texto até 120; vazio vira `null` |
| `countryCode` | 2 letras (vira maiúsculas) |
| `latitude` / `longitude` | −90..90 / −180..180 |
| `startDate`, `endDate` | `YYYY-MM-DD` real; **volta ≥ ida** |
| `accommodation` / `activities` | até 200 / 2000 caracteres |
| `transport` | `aviao` (padrão) \| `carro` \| `onibus` |
| `currencyCode` | 3 letras (ISO 4217) |
| `exchangeRate` | número > 0 |
| `tempMin` / `tempMax` | −90..60; máx. ≥ mín. |
| `coverImage` | data URL `image/png\|jpeg\|webp\|gif` de até **2 MB** (upload) **ou** URL https; `null` = sem capa; omitido = capa automática |
| `coverImageSource` | `upload` \| `wikipedia` \| `externa` (o back deduz: data URL → `upload`) |

```bash
curl -b cookies.txt -X POST http://localhost:3000/api/trips \
  -H 'Content-Type: application/json' \
  -d '{
    "destination": "Tulum, México", "city": "Tulum", "region": "Quintana Roo",
    "countryCode": "MX", "latitude": 20.21173, "longitude": -87.46325,
    "startDate": "2027-06-10", "endDate": "2027-06-21",
    "accommodation": "Hostal Mulut Tulum", "transport": "aviao"
  }'
```

`201 Created` → `{ "trip": Trip }`. Como o destino é geolocalizado e vieram campos vazios, o back completa moeda, cotação, temperatura e capa — ver [Enriquecimento automático](#enriquecimento-automático-de-viagens):

```json
{ "trip": { "destination": "Tulum, México", "country": "México", "currencyCode": "MXN", "exchangeRate": 0.270836,
            "tempMin": 26.3, "tempMax": 30.5, "coverImageSource": "wikipedia", "coverImageUrl": "https://thumb.wikimedia.org/…/Tulum_2.jpg/1280px-Tulum_2.jpg", "…": "…" } }
```

Erro de validação (`400`):

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "Dados inválidos. Revise os campos informados.",
             "fields": { "destination": "Informe o destino.", "endDate": "A volta deve ser no mesmo dia ou depois da ida." } } }
```

### `GET /api/trips/{id}`

```bash
curl -b cookies.txt http://localhost:3000/api/trips/20b8d434-99f3-48a7-bd64-2fac54d25dd3
```

`200 OK` → `{ "trip": Trip }` · `404 NOT_FOUND` (`"Viagem não encontrada."`) se não existir, se o id for malformado ou se for de outro usuário.

### `PATCH /api/trips/{id}`

Atualiza qualquer subconjunto dos campos de `POST /api/trips` **e** do relato (`rating` 1–5, `companions` `sozinho|casal|familia|amigos|trabalho`, `expenses` ≥ 0, `experience` até 5000). Campo omitido = mantém; `null` = limpa.

```bash
curl -b cookies.txt -X PATCH http://localhost:3000/api/trips/20b8d434-99f3-48a7-bd64-2fac54d25dd3 \
  -H 'Content-Type: application/json' \
  -d '{"rating": 5, "experience": "Melhor viagem da vida!"}'
```

`200 OK` → `{ "trip": Trip }`. Regras extras:
- ida/volta e temperaturas são validadas **junto com o que já está salvo** (ex.: mandar só `endDate` anterior à ida salva → `400`);
- relato (`rating`, `companions`, `expenses`, `experience` não nulos) só vale para viagens `realizada` — numa planejada: `400 "Marque a viagem como realizada para registrar o relato."`;
- `coverImage` com data URL troca a capa por upload; com URL https usa a externa; `null` remove.
- Se o **destino mudar** e a capa atual for automática (Wikipedia ou URL), o back busca a foto do novo destino; **se não houver foto, a capa antiga é removida** (não fica a foto do destino anterior). Upload do usuário nunca é tocado.

### `DELETE /api/trips/{id}`

```bash
curl -b cookies.txt -X DELETE http://localhost:3000/api/trips/<id>   # 204 No Content
```

`404` se não existir/for de outro usuário.

### `POST /api/trips/complete`

Marca várias viagens como **realizadas** (`completedAt = agora`) com o relato de cada uma, **em transação**: se qualquer id não existir (ou for de outro usuário), nada é alterado (`404`). Retorna as viagens atualizadas na ordem enviada. Viagem que já era realizada mantém o `completedAt` original.

```bash
curl -b cookies.txt -X POST http://localhost:3000/api/trips/complete \
  -H 'Content-Type: application/json' \
  -d '{"trips":[{"id":"<uuid>","rating":5,"companions":"amigos","expenses":3500.5,"experience":"Linda!"},{"id":"<uuid2>"}]}'
```

`200 OK` → `{ "trips": [ Trip, … ] }`. Lista de 1 a 50 itens, ids em UUID e sem repetição (senão `400`, ex.: `fields["trips.0.id"]`). "Pular" o relato = enviar só o `id`.

### `GET /api/trips/{id}/cover`

Binário da imagem enviada por upload (somente o dono). Responde com o `Content-Type` real (`image/jpeg`, `image/png`, `image/webp`, `image/gif`), `X-Content-Type-Options: nosniff` e cache **privado**: com `?v=` (que o `coverImageUrl` já traz) → `private, max-age=31536000, immutable`; sem ele → `private, no-cache`.

```bash
curl -b cookies.txt -o capa.png 'http://localhost:3000/api/trips/<id>/cover?v=1791594012452'
```

`404` se a viagem não existir, for de outro usuário ou não tiver capa enviada (capa externa não passa por aqui — use a URL direta).

---

## Micro viagens

Todas exigem sessão (`401` sem ela). Uma **micro viagem** é um roteiro de um dia dentro de uma cidade, com **paradas em ordem**, e tem o mesmo ciclo `planejada` → `realizada` das viagens (mas é uma entidade separada: tabelas `micro_trips` e `micro_trip_stops`). Código: `src/app/api/micro-trips/**`, serviço em `src/server/micro-trips/` (`service.ts`, `schemas.ts`, `engine.ts`).

O **percurso** (distância e tempos) é calculado pelo **motor de roteiros** — o serviço Java [`triply-roteiros`](#serviço-java-triply-roteiros), chamado só pelo back (servidor a servidor, `ROTEIROS_URL`) — e gravado junto da micro viagem sempre que as paradas ou o modo mudam. É uma estimativa: distância em linha reta (Haversine) × **1,3** de desvio urbano; tempo pela velocidade média do modo.

| `mode` | Velocidade | Acréscimo por trecho |
|---|---|---|
| `a_pe` (padrão) | 4,5 km/h | — |
| `bicicleta` | 14 km/h | — |
| `transporte_publico` | 18 km/h | +6 min (espera) |
| `carro` | 22 km/h | +3 min (estacionar) |

Objeto `MicroTrip` (exemplo — micro viagem planejada do seed, resumida a 2 das 5 paradas):

```json
{
  "id": "8a7f3c52-41d6-4c8e-9b2a-6e0d1f5a7c31",
  "status": "planejada",
  "title": "Um dia na Paulista",
  "city": "São Paulo", "region": "São Paulo", "country": "Brasil", "countryCode": "BR",
  "latitude": -23.5475, "longitude": -46.63611,
  "date": "2027-03-13",
  "mode": "a_pe",
  "notes": "Começar cedo no MASP e terminar com um café perto da Casa das Rosas.",
  "rating": null, "completedAt": null,
  "stops": [
    { "id": "f1c2a3b4-0001-4d5e-8f60-7a8b9c0d1e01", "position": 0, "name": "MASP", "address": "Avenida Paulista, 1578 - Bela Vista",
      "category": "Museu", "latitude": -23.5614, "longitude": -46.6559, "durationMinutes": 120, "notes": null,
      "legDistanceKm": null, "legMinutes": null },
    { "id": "f1c2a3b4-0002-4d5e-8f60-7a8b9c0d1e02", "position": 1, "name": "Parque Trianon", "address": "Rua Peixoto Gomide, 949 - Jardim Paulista",
      "category": "Parque", "latitude": -23.5623, "longitude": -46.6573, "durationMinutes": 30, "notes": null,
      "legDistanceKm": 0.23, "legMinutes": 3 },
    "…"
  ],
  "route": { "distanceKm": 4.61, "travelMinutes": 61, "visitMinutes": 345, "totalMinutes": 406 },
  "createdAt": "2026-10-01T12:00:00.000Z", "updatedAt": "2026-10-01T12:00:00.000Z"
}
```

- `latitude`/`longitude` da micro viagem são o **centro da cidade** (centralizam o mapa e restringem a busca de lugares).
- `legDistanceKm`/`legMinutes` de cada parada = trecho **desde a parada anterior** (`null` na primeira).
- `route` é `null` com menos de 2 paradas ou quando o motor estava fora do ar ao salvar.

### `GET /api/micro-trips?status=planejada|realizada`

Lista as micro viagens do usuário, com paradas e percurso. Ordenação: **planejadas** primeiro (`date` crescente, sem data no fim), depois **realizadas** (`completedAt` decrescente); empate → criada mais recentemente primeiro.

```bash
curl -b cookies.txt 'http://localhost:3000/api/micro-trips?status=planejada'
```

`200 OK` → `{ "microTrips": [ MicroTrip, … ] }`. Status inválido: `400` com `fields.status = "Status inválido. Use planejada ou realizada."`.

### `POST /api/micro-trips`

Cria uma micro viagem **planejada**, **sem paradas** (`stops: []`, `route: null`).

| Campo | Regra |
|---|---|
| `title` | 1–120 caracteres (obrigatório) |
| `city` | 1–120 caracteres (obrigatório) — o front usa o `name` de `GET /api/destinations/search` |
| `latitude` / `longitude` | −90..90 / −180..180 (obrigatórios) — centro da cidade |
| `region`, `country` | texto até 120; vazio vira `null` |
| `countryCode` | 2 letras (vira maiúsculas) |
| `date` | `YYYY-MM-DD` real (opcional) |
| `mode` | `a_pe` (padrão) \| `bicicleta` \| `transporte_publico` \| `carro` |
| `notes` | até 2000 caracteres |

```bash
curl -b cookies.txt -X POST http://localhost:3000/api/micro-trips \
  -H 'Content-Type: application/json' \
  -d '{
    "title": "Domingo de bicicleta no Ibirapuera", "city": "São Paulo", "region": "São Paulo",
    "country": "Brasil", "countryCode": "BR", "latitude": -23.5475, "longitude": -46.63611,
    "date": "2027-04-18", "mode": "bicicleta"
  }'
```

`201 Created` → `{ "microTrip": MicroTrip }` (com `stops: []` e `route: null`). Erro de validação:

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "Dados inválidos. Revise os campos informados.",
             "fields": { "title": "Informe o título.", "latitude": "A latitude deve ser um número.", "longitude": "A longitude deve ser um número." } } }
```

Outras mensagens: `fields.mode = "Modo inválido. Use a_pe, bicicleta, transporte_publico ou carro."`, `fields.date = "A data não é válida."`, `fields.countryCode = "O código do país deve ter 2 letras (ex.: BR)."`.

### `GET /api/micro-trips/{id}`

```bash
curl -b cookies.txt http://localhost:3000/api/micro-trips/8a7f3c52-41d6-4c8e-9b2a-6e0d1f5a7c31
```

`200 OK` → `{ "microTrip": MicroTrip }` · `404 NOT_FOUND` (`"Micro viagem não encontrada."`) se não existir, se o id for malformado ou se for de outro usuário.

### `PATCH /api/micro-trips/{id}`

Atualiza qualquer subconjunto dos campos de `POST` e mais `status` e `rating`. **Não mexe nas paradas** (para isso, `PUT …/stops`). Campo omitido = mantém; `null` = limpa.

```bash
curl -b cookies.txt -X PATCH http://localhost:3000/api/micro-trips/8a7f3c52-41d6-4c8e-9b2a-6e0d1f5a7c31 \
  -H 'Content-Type: application/json' \
  -d '{"status": "realizada", "rating": 5}'
```

`200 OK` → `{ "microTrip": MicroTrip }`. Regras:
- `status: "realizada"` preenche `completedAt` (quem já era realizada mantém a data original);
- `status: "planejada"` volta para planejada e **limpa** `completedAt` e `rating`;
- `rating` (inteiro de 1 a 5) só vale para realizadas (ou junto com `status: "realizada"`). Numa planejada: `400` com `message = "Marque a micro viagem como realizada para avaliar."` e `fields.rating = "Só é possível avaliar micro viagens realizadas."`. Fora de 1..5: `"A avaliação deve ser de 1 a 5 estrelas."`;
- mudar o `mode` **recalcula os tempos** de cada trecho no motor (se houver ao menos 2 paradas). Com o motor fora do ar, a mudança é salva e o percurso fica `null`.

### `DELETE /api/micro-trips/{id}`

```bash
curl -b cookies.txt -X DELETE http://localhost:3000/api/micro-trips/<id>   # 204 No Content
```

Exclui a micro viagem e as paradas (`ON DELETE CASCADE`). `404` se não existir/for de outro usuário.

### `PUT /api/micro-trips/{id}/stops`

**Substitui** todas as paradas pela lista enviada, **na ordem de visita**, e recalcula o percurso. De 0 a 25 paradas; cada parada salva ganha um id novo.

| Campo (cada item de `stops`) | Regra |
|---|---|
| `name` | 1–160 caracteres (obrigatório) |
| `latitude` / `longitude` | −90..90 / −180..180 (obrigatórios) |
| `address` | até 300 caracteres |
| `category` | até 60 caracteres (o front envia a do `GET /api/places`, ex.: `"Museu"`) |
| `durationMinutes` | inteiro de 0 a 720; **padrão 60** |
| `notes` | até 500 caracteres |

```bash
curl -b cookies.txt -X PUT http://localhost:3000/api/micro-trips/<id>/stops \
  -H 'Content-Type: application/json' \
  -d '{"stops": [
    {"name": "MASP", "address": "Avenida Paulista, 1578 - Bela Vista", "category": "Museu", "latitude": -23.5614, "longitude": -46.6559, "durationMinutes": 90},
    {"name": "Japan House", "address": "Avenida Paulista, 52 - Bela Vista", "category": "Galeria", "latitude": -23.5707, "longitude": -46.6455, "durationMinutes": 45},
    {"name": "Parque Ibirapuera", "address": "Vila Mariana", "category": "Parque", "latitude": -23.5874, "longitude": -46.6576, "durationMinutes": 120}
  ]}'
```

`200 OK` → `{ "microTrip": MicroTrip }`. De bicicleta, o exemplo dá trechos de 1,93 km/8 min e 2,9 km/12 min e `route = { "distanceKm": 4.83, "travelMinutes": 20, "visitMinutes": 255, "totalMinutes": 275 }`.

- Com menos de 2 paradas não há percurso (`route: null`).
- **Motor fora do ar** (ou lento demais — prazo de 25 s): as paradas são salvas **mesmo assim**, sem trechos (`legDistanceKm`/`legMinutes` `null`) e com `route: null`. A resposta continua `200`; o percurso volta na próxima vez que as paradas (ou o modo) forem salvas com o motor no ar.
- Erros `400`: `fields.stops = "O roteiro pode ter no máximo 25 paradas."` ou `"Informe a lista de paradas."`; por item, `fields["stops.1.name"] = "Informe o nome da parada."`, `fields["stops.1.durationMinutes"] = "O tempo na parada deve ser de 0 a 720 minutos."`.

### `POST /api/micro-trips/{id}/optimize`

Reordena as paradas salvas para o **menor percurso** e grava a nova ordem, com o percurso recalculado. Sem corpo.

- A **primeira parada fica fixa** (é o ponto de partida); o roteiro não volta ao início. Os ids das paradas são mantidos.
- Algoritmo (no Java): **vizinho mais próximo** a partir da primeira parada + **2-opt** até não melhorar; também aplica o 2-opt à ordem atual e fica com a melhor. O custo é a distância. O resultado nunca é pior que a ordem atual.
- Exige **ao menos 3 paradas**: senão `400` com `message` e `fields.stops = "Adicione ao menos 3 paradas para otimizar o roteiro."`.
- Aqui o motor é indispensável: fora do ar → `502 EXTERNAL_API_ERROR` e nada muda:

```json
{ "error": { "code": "EXTERNAL_API_ERROR", "message": "O motor de roteiros não respondeu. Se ele estava parado, pode levar até 1 minuto para acordar: tente de novo em instantes." } }
```

```bash
curl -b cookies.txt -X POST http://localhost:3000/api/micro-trips/8a7f3c52-41d6-4c8e-9b2a-6e0d1f5a7c31/optimize
```

No seed, "Um dia na Paulista" (a pé) sai de MASP → Parque Trianon → Instituto Moreira Salles → Japan House → Casa das Rosas (4,61 km, 61 min andando) para MASP → **Instituto Moreira Salles → Parque Trianon** → Japan House → Casa das Rosas (**4,43 km, 59 min**).

### `GET /api/places?q=&lat=&lon=`

Busca lugares (museus, parques, restaurantes…) para virar parada, **perto de `lat`/`lon`** — o centro da cidade da micro viagem. Os três parâmetros são obrigatórios; `q` com 2 a 100 caracteres. Até 8 resultados, dentro de uma caixa de ±0,35° (~35 km) em volta do ponto, com prioridade para os mais próximos.

Quem busca é o motor de roteiros, que consulta a API **Photon** (komoot, dados do OpenStreetMap), descarta lugares sem nome ou coordenadas, traduz a categoria para pt-BR (`museum` → `"Museu"`; sem tradução → `null`), monta o endereço ("Rua, número - bairro") e guarda o resultado em cache por 10 minutos.

```bash
curl -b cookies.txt 'http://localhost:3000/api/places?q=MASP&lat=-23.5475&lon=-46.63611'
```

```json
{ "results": [
  { "id": "N4337375691", "name": "Museu de Arte de São Paulo Assis Chateaubriand", "address": "Avenida Paulista, 1578 - Bela Vista",
    "category": "Museu", "latitude": -23.5613991, "longitude": -46.6558819 }
] }
```

`id` = tipo + id do OpenStreetMap (`N` nó, `W` via, `R` relação). Erros: `400` (`fields.q = "Digite ao menos 2 caracteres."`, `fields.lat = "Informe a latitude (lat)."`…) · `502 EXTERNAL_API_ERROR` se o motor ou o Photon estiverem fora do ar (prazo de 12 s; lista vazia seria enganosa).

**Acordar o motor:** `GET /api/micro-trips`, `POST /api/micro-trips` e `GET /api/micro-trips/{id}` disparam, **depois de responder** (`after()` do Next), um `GET /health` no motor (prazo de 60 s). Quem abre as micro viagens logo vai buscar lugares ou salvar paradas, então o Render tem esse tempo para acordar.

---

## Destinos (APIs externas)

Exigem sessão (protege a cota das APIs gratuitas). São as rotas que expõem ao front o consumo das APIs externas (ver [APIs externas consumidas](#apis-externas-consumidas)).

### `GET /api/destinations/search?q=`

Autocomplete de destinos (até 8 resultados), `q` com 2 a 100 caracteres. O back pede até 40 resultados à Open-Meteo e devolve os 8 melhores segundo uma pontuação que soma a **relevância do nome** (igual ao digitado › começa com ele › contém › nome alternativo, como "Banguecoque" para "Bangkok") e a **importância do lugar** (`log10(população)` + bônus por tipo: país, capital, sede de estado/município, ilha). Cidades famosas vêm antes de lugarejos homônimos: "Bangkok" → Banguecoque, "Madri" → Madrid, "Tokyo" → Tóquio, "Nova York"/"New York" → Nova Iorque (a Open-Meteo só acha a cidade por "NYC", que o back consulta junto), "Bali" → a ilha da Indonésia. Aeroportos, parques, montes e outros pontos de interesse são descartados. `label` já vem pronto para usar como `destination`:
Brasil → `"Barra Grande - Piauí"` · exterior → `"Tulum, México"` · país → `"México"`.

```bash
curl -b cookies.txt 'http://localhost:3000/api/destinations/search?q=Maragogi'
```

```json
{ "results": [
  { "id": "3395458", "name": "Maragogi", "region": "Alagoas", "country": "Brasil", "countryCode": "BR", "latitude": -9.01222, "longitude": -35.2225, "label": "Maragogi - Alagoas" },
  { "id": "3457850", "name": "Maragogipe", "region": "Bahia", "country": "Brasil", "countryCode": "BR", "latitude": -12.77778, "longitude": -38.91944, "label": "Maragogipe - Bahia" }
] }
```

Erros: `400` (`q` ausente/curto) · `502 EXTERNAL_API_ERROR` se o serviço de geocodificação estiver fora do ar (aqui o erro é honesto: lista vazia seria enganosa).

### `GET /api/destinations/insights?name=&countryCode=&lat=&lon=&start=&end=`

Informações do destino para o painel "Sobre o destino". Informe ao menos `name`, `countryCode` ou `lat`+`lon`; `start`/`end` (`YYYY-MM-DD`) são opcionais e definem o período do clima. `name` aceita o nome da cidade ou o `label` da busca.

```bash
curl -b cookies.txt 'http://localhost:3000/api/destinations/insights?name=Tulum&countryCode=MX&lat=20.21173&lon=-87.46325&start=2027-06-10&end=2027-06-21'
```

```json
{
  "country":  { "code": "MX", "name": "México", "flagUrl": "https://flagcdn.com/w320/mx.png" },
  "currency": { "code": "MXN", "name": "Peso mexicano", "symbol": "MX$", "rateToBRL": 0.270836, "label": "1 MXN = R$ 0,27",
                "updatedAt": "2026-10-09T21:03:56.000Z", "source": "AwesomeAPI", "sourceUrl": "https://docs.awesomeapi.com.br/api-de-moedas" },
  "climate":  { "min": 26.3, "max": 30.5, "label": "≈ 26 a 31 °C", "source": "historico" },
  "image":    { "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/85/Tulum_2.jpg/1280px-Tulum_2.jpg", "source": "Wikipedia",
                "attribution": "Popo le Chien", "license": "CC BY-SA 3.0", "pageUrl": "https://commons.wikimedia.org/wiki/File:Tulum_2.jpg" }
}
```

**Cada bloco falha sozinho:** se uma API externa estiver fora do ar, aquele bloco vem `null` e a resposta continua `200`. Detalhes:

- `currency`: para BRL, `rateToBRL = 1`, `label = "R$ 1,00"` e nenhuma chamada externa. Cotações muito pequenas ganham mais casas (`1 IDR = R$ 0,00028`). `sourceUrl` é o link de atribuição (obrigatório para a ExchangeRate-API: exibir "Cotações por ExchangeRate-API").
- `climate.source`: `previsao` (todo o período nos próximos 16 dias, ou sem datas → próximos 7 dias) ou `historico` (mesmas datas de um ano anterior já completo, ou as datas reais se o período já passou). Período limitado a 31 dias; dias sem dado são ignorados. `label` = `"≈ 20 °C"` ou `"≈ 25 a 30 °C"`. Atribuição: "Dados meteorológicos: Open-Meteo (CC BY 4.0)".
- `image`: foto da Wikipédia (1280 px; SVG descartado). Quando o `name` é um **país inteiro** ("México", "Indonésia" — mesmo que `lat`/`lon` sejam de uma cidade dele, como Tulum ou Bali), o artigo do país só tem bandeira/mapa em SVG; por isso a foto sugerida vem da **capital** do país. `attribution`/`license`/`pageUrl` vêm do Wikimedia Commons — exibir os créditos é exigido pela licença.

Erros: `400` (nenhum identificador do destino, `lat` sem `lon`, datas inválidas ou volta antes da ida).

---

## Enriquecimento automático de viagens

`POST /api/trips` e `PATCH /api/trips/{id}` usam o mesmo serviço de insights para completar a viagem, **sem nunca impedir o salvamento** (erro ou lentidão de API externa = campo fica vazio; orçamento total de 8 s).

Só ocorre quando o destino é **geolocalizado** (`latitude`+`longitude` ou `countryCode`). Valores enviados pelo cliente sempre vencem; `null` e campos omitidos são considerados "vazios".

| Campo | Criação (`POST`) | Edição (`PATCH`) |
|---|---|---|
| `country` | preenchido a partir do `countryCode` (offline) | idem, se estiver vazio |
| `currencyCode`, `exchangeRate`, `exchangeRateAt` | se cotação/moeda vazias (moeda padrão do país; se o cliente mandou só o código, busca a cotação dele) | se o destino mudou, se a cotação estava vazia, ou se o cliente mandou outro `currencyCode` sem cotação |
| `tempMin`, `tempMax` | se ambos vazios e houver `latitude`/`longitude` | se destino **ou datas** mudaram, ou se estavam vazios — exceto se o cliente mandou as temperaturas |
| `coverImage` (`coverImageSource = "wikipedia"`) | se `coverImage` foi **omitido** (`null` = "sem capa", respeitado) | só se o destino mudou e a capa atual **não é upload** (Wikipedia, URL ou inexistente): troca pela foto do novo destino ou, se não houver, **remove** a capa; **nunca** toca em upload |

---

## APIs externas consumidas

Todas **gratuitas e consumidas só pelo back-end** (o navegador nunca chama diretamente), em `src/server/external/*`.

| Serviço | Para quê | Endpoint | Chave | Cache |
|---|---|---|---|---|
| **Open-Meteo Geocoding** | Autocomplete de destinos (cidade, estado, país, lat/lon) e desambiguação de homônimos | `geocoding-api.open-meteo.com/v1/search?name=&count=40&language=pt` | não | 7 dias |
| **Open-Meteo Forecast** | Temperatura prevista (período todo em ≤ 16 dias) | `api.open-meteo.com/v1/forecast` | não | 3 h |
| **Open-Meteo Archive** | Temperatura histórica (mesmas datas de um ano anterior) | `archive-api.open-meteo.com/v1/archive` | não | 30 dias |
| **AwesomeAPI** | Cotação moeda → BRL (usa `bid`) — fonte primária | `economia.awesomeapi.com.br/json/last/{MOEDA}-BRL` | não | 1 h |
| **ExchangeRate-API** (open access) | Cotação — 1º fallback (cobre IDR e mais; atribuição obrigatória) | `open.er-api.com/v6/latest/{MOEDA}` | não | 1 h |
| **Frankfurter** (BCE) | Cotação — 2º fallback | `api.frankfurter.dev/v1/latest?base={MOEDA}&symbols=BRL` | não | 1 h |
| **Wikipédia (MediaWiki)** | Imagem de capa sugerida (`prop=pageimages`, 1280 px), em pt e depois en | `{pt,en}.wikipedia.org/w/api.php` | não | 7 dias |
| **Wikimedia Commons** | Autor e licença da imagem (`prop=imageinfo&iiprop=extmetadata`) | `commons.wikimedia.org/w/api.php` | não | 30 dias |
| **flagcdn** | Bandeira do país (só gera a URL; o navegador carrega a imagem) | `flagcdn.com/w320/{cca2}.png` | não | — |
| **`world-countries`** (npm, dataset estático) | País → nome em português e moeda principal (a REST Countries v3.1 foi desativada) | sem rede | — | — |

**Como o back se protege das APIs externas** (`src/server/external/http.ts` e `cache.ts`):

- **Timeout de 5 s** por chamada e `User-Agent: Triply/1.0 (projeto academico DSW3)` em todas.
- **Erro nunca vira exceção:** falha, timeout ou resposta inesperada devolvem `null`; a rota responde normalmente com aquele bloco `null`.
- **Cache em duas camadas** (coluna *Cache* = validade no Data Cache): (1) memória, para resposta rápida e junção de chamadas simultâneas iguais; (2) **Data Cache do Next** (`fetch` com `next.revalidate`), **persistente e compartilhado entre instâncias e deploys**. Só respostas bem-sucedidas (2xx) entram no Data Cache — falhas (429, 5xx, timeout) nunca são guardadas; na memória uma falha fica só 30 s para não martelar um serviço fora do ar. Efeito prático: depois de ensaiar a demonstração uma vez, fotos, cotações e buscas ficam "aquecidas" mesmo em outras instâncias da Vercel (e as chamadas deixam de competir pelo limite de requisições da Wikimedia, que compartilha IPs entre projetos).
- **Respeita `429 Too Many Requests`:** o host entra em pausa pelo `Retry-After` (a Wikimedia limita rajadas de requisições).
- **Cadeia de fallback da cotação:** AwesomeAPI → ExchangeRate-API → Frankfurter → `null`.

**Micro viagens:**

| Serviço | Para quê | Quem chama | Chave | Cache |
|---|---|---|---|---|
| **Photon** (komoot) | Busca de lugares (paradas) perto do centro da cidade | o **serviço Java** (`GET photon.komoot.io/api/?q=&lat=&lon=&limit=&bbox=`, timeout 5 s, `User-Agent` próprio) | não | 10 min (memória do Java, até 500 buscas) |
| **OpenStreetMap — tiles** | Imagens do mapa (Leaflet) | o **navegador** (`tile.openstreetmap.org/{z}/{x}/{y}.png`) | não | cache HTTP do navegador |

Dados do Photon e do mapa: **© colaboradores do OpenStreetMap, ODbL** — o mapa exibe a atribuição "© OpenStreetMap" com link.

Atribuições exibidas na interface: "Dados meteorológicos: Open-Meteo (CC BY 4.0)", "Cotações por ExchangeRate-API" (quando for a fonte), autor/licença/link de cada imagem (CC BY / CC BY-SA do Commons) e "© OpenStreetMap" no mapa.

---

## Serviço Java (`triply-roteiros`)

Motor de roteiros em **Java 21 + Spring Boot** (pasta [`roteiros/`](../roteiros/)), hospedado no **Render** (plano gratuito, Docker, Blueprint em [`render.yaml`](../render.yaml)). É **stateless**: não tem banco, sessão nem segredo — recebe coordenadas e devolve cálculos. **Não é uma API pública do Triply:** o front nunca o chama; quem chama é o back do Next (`src/server/micro-trips/engine.ts`), servidor a servidor, em `ROTEIROS_URL`. O cliente valida cada resposta com zod e trata qualquer falha (timeout, status de erro, formato inesperado) como "motor indisponível" (`null`).

| Método e rota | Corpo / query | Resposta |
|---|---|---|
| `POST /v1/route/summary` | `{ "mode": "a_pe", "stops": [{ "latitude", "longitude", "durationMinutes" }, …] }` (1 a 25 paradas) | `{ "legs": [{ "distanceKm", "minutes" }, …], "distanceKm", "travelMinutes", "visitMinutes", "totalMinutes" }` — `legs[i]` é o trecho da parada *i* para a *i+1* |
| `POST /v1/route/optimize` | o mesmo corpo | `{ "order": [0, 2, 1, 3, 4], "summary": { …como acima, já na nova ordem } }` — `order` é uma permutação dos índices recebidos, sempre com `order[0] = 0` |
| `GET /v1/places?q=&lat=&lon=&limit=` | `q` 2–100 caracteres, `limit` 1–15 (padrão 8; o Next pede 8) | `{ "results": [{ "id", "name", "address", "category", "latitude", "longitude" }] }` |
| `GET /health` | — | `{ "status": "ok" }` (usado pelo *health check* do Render e pelo `wakeEngine` do Next) |

```bash
curl -s -X POST http://localhost:8080/v1/route/summary -H 'Content-Type: application/json' -d '{
  "mode": "a_pe",
  "stops": [
    {"latitude": -23.5614, "longitude": -46.6559, "durationMinutes": 120},
    {"latitude": -23.5623, "longitude": -46.6573, "durationMinutes": 30}
  ]}'
# {"legs":[{"distanceKm":0.23,"minutes":3}],"distanceKm":0.23,"travelMinutes":3,"visitMinutes":150,"totalMinutes":153}
```

**Cálculo:** distância do trecho = Haversine (raio da Terra 6371 km) × **1,3**, arredondada a 2 casas; minutos = `arredonda(km / velocidade × 60 + acréscimo do modo)` (tabela em [Micro viagens](#micro-viagens)). Trecho com menos de 50 m conta como o mesmo lugar (0 min). `distanceKm` total = soma dos trechos; `visitMinutes` = soma de `durationMinutes`.

**Erros** no mesmo formato `ApiError` do Next: `400 VALIDATION_ERROR` (`message = "Confira os dados enviados."`, com `fields`, ex.: `mode`, `stops`, `stops[0].latitude`), `404`/`405` para rota/método inexistente, `502 EXTERNAL_API_ERROR` quando o Photon falha (`"Não foi possível buscar lugares agora. Tente de novo em instantes."`) e `500 INTERNAL_ERROR`. O Next não repassa essas mensagens: para o front, qualquer falha do motor vira o `502` de [`optimize`](#post-apimicro-tripsidoptimize) e [`places`](#get-apiplacesqlatlon), ou `route: null` ao salvar paradas.

**Render gratuito:** o serviço "dorme" depois de ~15 min sem requisições e leva perto de 1 minuto para acordar; por isso os prazos do cliente são de 25 s (percurso), 12 s (lugares) e 60 s (`/health`), e as rotas de leitura das micro viagens o acordam em segundo plano.

---

## Variáveis de ambiente

| Variável | Obrigatória | Para quê |
|---|---|---|
| `JWT_SECRET` | **sim** | Assina a sessão (HS256); mínimo de 32 caracteres. |
| `DB_DRIVER` | não | `memory` (padrão) ou `postgres` (produção). |
| `DATABASE_URL` | no modo `postgres` | Conexão do app (na Neon, a URL **pooled**). |
| `DATABASE_URL_UNPOOLED` | não | Conexão direta, usada pelas migrações (`npm run db:migrate`). |
| `ROTEIROS_URL` | não | URL base do motor de roteiros (serviço Java). Padrão: `http://localhost:8080`. Em produção, a URL do serviço no Render (ex.: `https://triply-roteiros.onrender.com`). |

No serviço Java: `PORT` (definida pelo Render; local 8080) e `PHOTON_URL` (padrão `https://photon.komoot.io`). Nenhuma é segredo.

---

## Como testar

```bash
# Padrão local: banco em memória — não há o que migrar nem semear; basta `npm run dev`.
# Modo Postgres, o de produção (DB_DRIVER=postgres + DATABASE_URL):
npm run db:migrate   # aplica as migrações (drizzle/)
npm run db:seed      # recria as 6 contas demo, com as viagens e as micro viagens de cada uma (idempotente)
# Motor de roteiros (opcional; sem ele as micro viagens ficam sem percurso, otimização e busca):
cd roteiros && JAVA_HOME=/opt/homebrew/opt/openjdk@21 ./mvnw spring-boot:run   # http://localhost:8080
```

Contas demo — todas com a senha **`triply123`**: `enzo@triply.app` (Enzo Rodrigues), `tabata@triply.app`, `pietra@triply.app`, `vitor@triply.app`, `wesley@triply.app` e `adilson@triply.app`. **Cada conta tem a sua própria cópia** das 7 viagens — 2 realizadas (Espanha, França) e 5 planejadas (Maragogi, México, Indonésia, Barra Grande, Natal), com ids fixos (os da conta do Enzo estão em `src/db/seed-data.ts`; os das outras contas são derivados dele de forma determinística). Cada conta também tem **2 micro viagens** em São Paulo: "Um dia na Paulista" (planejada, a pé, 5 paradas fora da melhor ordem — boa para testar `optimize`) e "Centro histórico de São Paulo" (realizada, transporte público, 5 paradas). Como toda viagem é do usuário logado, editar, concluir ou apagar numa conta não afeta as demais, e o id de uma viagem de outra conta responde `404`. Esses e-mails já existem: `POST /api/auth/register` com um deles responde `409`.

```bash
BASE=http://localhost:3000
curl -s -c c.txt -X POST $BASE/api/auth/login -H 'Content-Type: application/json' \
  -d '{"email":"enzo@triply.app","password":"triply123"}'
curl -s -b c.txt $BASE/api/profile
curl -s -b c.txt "$BASE/api/trips?status=realizada"
curl -s -b c.txt "$BASE/api/destinations/search?q=Bali"
curl -s -b c.txt "$BASE/api/micro-trips"
curl -s -b c.txt -X POST "$BASE/api/micro-trips/8a7f3c52-41d6-4c8e-9b2a-6e0d1f5a7c31/optimize"
curl -s -b c.txt "$BASE/api/places?q=Ibirapuera&lat=-23.5475&lon=-46.63611"
```

Scripts `db:*` (só no modo Postgres): `db:generate` (gera migração a partir de `src/db/postgres/schema.ts`), `db:migrate`, `db:seed`, `db:studio`.

Mapa do código do back-end: `src/db` (camada de dados: interfaces de repositório, `memory/` e `postgres/`, dados de demonstração) · `src/server/auth` (bcrypt, JWT, cookie, `requireUser`) · `src/server/http` (erros `ApiError`, respostas, validação zod) · `src/server/trips` e `src/server/users` (schemas, serializers, serviços) · `src/server/external` (clientes das APIs externas) · `src/server/destinations` (insights) · `src/server/micro-trips` (micro viagens e `engine.ts`, o cliente do motor de roteiros) · `roteiros/` (serviço Java) · `src/app/api/**/route.ts` (rotas) · `src/proxy.ts` (proteção de páginas).
