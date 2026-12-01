# Parte 2 do Triply — plano e registro

Três entregas: **banco de dados**, **micro viagens** (passeios dentro de uma cidade, como um roteiro por São Paulo) e **um módulo em Java**. As duas últimas andam juntas: o módulo Java é o motor que calcula os roteiros das micro viagens. Assim o Java tem uma função real no produto, e não fica como uma peça isolada só para cumprir o requisito.

Este arquivo começou como plano. Agora ele registra **o que foi feito**, **o que mudou em relação ao plano** e **o que ainda falta**.

## Situação em 30/11/2026

| Entrega | Código | Produção |
|---|---|---|
| Banco (PostgreSQL) | Pronto; nova migração `drizzle/0002_micro_trips.sql` | Neon (`triply-db`, plano Free) ligado ao projeto da Vercel, com as 3 migrações e o seed aplicados. `DB_DRIVER=postgres` em produção e prévia |
| Micro viagens (API) | Pronta: 7 rotas + `/api/places`, documentadas no OpenAPI (23 operações no total) | No ar na prévia da branch; vai para produção com o merge da PR |
| Micro viagens (telas) | Prontas: lista, criação e detalhe com mapa, busca de lugares, paradas, otimizar, resumo e "marcar como realizada" | Jornada conferida na prévia (desktop) pelo `cliente-simulado` |
| Serviço Java (`roteiros/`) | Pronto, 41 testes | No ar em `https://triply-roteiros.onrender.com` (plano Free) |
| Documentação | README, `/sobre`, `docs/API.md`, `docs/SPEC.md`, guia (com o capítulo [05](guia/05-micro-viagens-e-java.md)) | — |

---

## Como ficou a arquitetura

```mermaid
flowchart LR
  F["Front (Next.js)"] -->|/api/*| N["Back Next.js<br/>(Vercel)"]
  N -->|usuários, viagens,<br/>micro viagens e paradas| PG[("PostgreSQL<br/>Neon")]
  N -->|ROTEIROS_URL<br/>JSON, servidor a servidor| J["Motor de roteiros<br/>triply-roteiros (Java)<br/>Render · stateless"]
  J -->|busca de lugares| PH["Photon<br/>(OpenStreetMap)"]
  F -.->|tiles do mapa| OSM["OpenStreetMap"]
```

- O front continua falando **só com `/api/*`** do Next. Ele nunca chama o Java.
- O Next confere a sessão, valida a entrada, **grava as micro viagens no banco** e chama o Java só para calcular (percurso, otimização) e buscar lugares.
- O Java **não tem banco nem segredo**: recebe coordenadas e textos de busca e devolve cálculos.
- O mapa usa Leaflet; os tiles do OpenStreetMap são imagens carregadas pelo navegador.

---

## O que mudou em relação ao plano

| Plano original | Como ficou | Por quê |
|---|---|---|
| Java com o CRUD das micro viagens (Spring Data JPA + Flyway no schema `roteiros` do mesmo Neon) | **Java stateless.** As micro viagens são gravadas pelo **Next** (Drizzle, schema `public`, migração `0002_micro_trips.sql`), na mesma camada de repositórios das viagens (`MicroTripsRepository`, com implementação em memória e em Postgres) | Um só dono do banco: sem dois ORMs disputando o mesmo Neon, sem credencial do banco no Render e com o modo memória funcionando para micro viagens também. O Java fica com o que ele faz de melhor aqui: cálculo |
| Segurança por `X-Internal-Token` (segredo compartilhado) e `X-User-Id` | **Sem token e sem usuário.** O Java só recebe coordenadas; quem confere sessão e dono é o Next | Sem dados de usuário no Java, não há o que proteger com token; e não há segredo para vazar ou configurar no Render |
| Variáveis `ROTEIROS_URL` e `ROTEIROS_TOKEN` | Só **`ROTEIROS_URL`** (padrão `http://localhost:8080`) | Consequência do item acima |
| Cliente em `src/server/micro-trips/client.ts`; Java fora → `503` | Cliente em [`engine.ts`](../src/server/micro-trips/engine.ts). Java fora → paradas **salvas sem percurso** (`route: null`); só otimizar e buscar lugares respondem **`502 EXTERNAL_API_ERROR`** (o mesmo código já usado para serviço externo) | Salvar o roteiro não deve depender de um serviço que pode estar dormindo |
| Photon falhou → resposta vazia | Photon falhou → **`502`** | Lista vazia seria enganosa ("não existe nenhum museu aqui"); é a mesma regra da busca de destinos |
| Aquecer o Render antes de apresentar (manual) | Além disso, `GET`/`POST` das micro viagens chamam `/health` do Java **depois de responder** (`after()` do Next) | Quem abre as micro viagens logo vai buscar lugares: o Render ganha esse tempo para acordar |
| Tipos `StopInput` e `PlaceSearchResult` | `MicroTripStopInput`, `MicroTripStopsInput`, `PlaceResult`, `PlaceSearchResponse` e o percurso salvo dentro da micro viagem (`route` + trechos em cada parada) | Nomes alinhados ao resto do contrato (`src/types/api.ts`) |
| Spring Boot com Web, Validation, Data JPA, PostgreSQL Driver e Flyway | Spring Boot **3.5** só com **Web** e **Validation** | Sem banco no Java |

### Decisões (as perguntas que estavam em aberto)

1. **O que o professor pede do módulo Java?** Nada específico. Seguimos com um serviço Spring Boot hospedado fora da Vercel (Render), chamado pelo back.
2. **Micro viagem ligada a uma viagem existente?** **Não: micro viagem é independente** (sem `trip_id`). Dá para ligar depois sem quebrar nada (coluna anulável).
3. **Mapa na entrega?** **Sim, o mapa entrou** (Leaflet + tiles do OpenStreetMap, paradas numeradas e a linha do percurso).

---

## Fases

### Fase 0 — Preparação
- [x] A correção do contador (`fix/contador-perfil`) entrou junto, na mesma PR: a `feat/parte-2` nasceu dela.
- [x] JDK 21 instalado (`brew install openjdk@21`; o Maven vem no *wrapper*).
- [x] Conta no Render criada (login pelo GitHub do Enzo). Neon e Render ficam na conta do Enzo.

### Fase 1 — Banco (Neon)
- [x] Código do Postgres (Drizzle) e migrações prontos; nova migração `0002_micro_trips.sql` (tabelas `micro_trips` e `micro_trip_stops`, enum `micro_trip_mode`).
- [x] Seed com 2 micro viagens por conta de demonstração ("Um dia na Paulista" e "Centro histórico de São Paulo"), nos dois modos.
- [x] README, `/sobre` e guia atualizados: Postgres em produção; os avisos de "dados somem" valem só para o modo memória.
- [x] Integração Neon instalada pelo Marketplace da Vercel (banco `triply-db`, Washington D.C. `iad1`, a mesma região das funções), conectada a produção e prévia com o prefixo `DATABASE` (`DATABASE_URL` e `DATABASE_URL_UNPOOLED`).
- [x] `DB_DRIVER=postgres` em produção e prévia; `JWT_SECRET` passou a valer também na prévia.
- [x] Migrações e seed aplicados pelo editor de SQL do painel, num único bloco transacional, registrando as migrações em `drizzle.__drizzle_migrations` como o `drizzle-kit migrate` faz (assim um `npm run db:migrate` futuro só aplica as novas). Conferido: 6 contas, 42 viagens, 12 micro viagens, 60 paradas, 3 migrações.
- [ ] Depois do merge: testar em produção o caso da parte 1 (criar uma viagem, recarregar várias vezes e abrir o detalhe) e os contadores do perfil.
- [ ] Decidir se o cálculo do contador do perfil volta para o servidor (`/api/profile`), já que com banco real as duas requisições enxergam os mesmos dados.

**Pronto quando:** dados criados em produção persistem entre recargas e deploys.

### Fase 2 — Contrato das micro viagens
- [x] Tipos em `src/types/api.ts` (seção "Micro viagens").
- [x] Rotas públicas (as que o front usa):

| Método e rota | O que faz |
|---|---|
| `GET /api/micro-trips?status=` | Lista as micro viagens do usuário |
| `POST /api/micro-trips` | Cria (título, cidade, centro da cidade, data, modo), sem paradas |
| `GET /api/micro-trips/{id}` | Detalhe, com paradas e resumo do percurso |
| `PATCH /api/micro-trips/{id}` | Edita os dados, troca o modo (recalcula o percurso), marca como realizada ou volta para planejada |
| `DELETE /api/micro-trips/{id}` | Exclui |
| `PUT /api/micro-trips/{id}/stops` | Salva a lista de paradas na ordem enviada e recalcula o percurso |
| `POST /api/micro-trips/{id}/optimize` | Reordena as paradas para o menor percurso (≥ 3 paradas) e devolve o novo resumo |
| `GET /api/places?q=&lat=&lon=` | Busca lugares perto do centro da cidade |

- [x] Documentado no OpenAPI (`/api-docs`, tag "Micro viagens") e em `docs/API.md` (inclui o contrato interno `/v1/*` do Java).

### Fase 3 — Serviço Java (`roteiros/`)
- [x] Projeto Spring Boot 3.5 (Web, Validation), Java 21, Maven Wrapper.
- [x] `POST /v1/route/summary`: Haversine × 1,3 de desvio urbano; tempo por modo (a pé 4,5 km/h, bicicleta 14, transporte público 18 + 6 min por trecho, carro 22 + 3 min).
- [x] `POST /v1/route/optimize`: vizinho mais próximo + 2-opt, primeira parada fixa; também otimiza a partir da ordem atual e fica com a melhor.
- [x] `GET /v1/places`: cliente do Photon com timeout de 15 s, `User-Agent` próprio, busca restrita a ±0,35° do centro e cache de 10 min; falha → `502`.
- [x] Erros no formato `ApiError` do Next, mensagens em pt-BR.
- [x] Testes escritos (JUnit para distâncias, cálculo e otimizador; MockMvc para os endpoints; servidor falso para o Photon).
- [x] `Dockerfile` (build com o *wrapper*, imagem final só com o JRE) e `GET /health`.
- [x] Blueprint do Render em `render.yaml` (raiz do repositório).
- [x] `./mvnw test` verde (41 testes) e o serviço testado localmente com o back do Next.

### Fase 4 — Ponte no Next
- [x] [`src/server/micro-trips/engine.ts`](../src/server/micro-trips/engine.ts): chama `ROTEIROS_URL` com prazos (25 s percurso, 20 s lugares, 60 s `/health`) e valida a resposta com zod; qualquer falha vira `null`.
- [x] Route handlers em `src/app/api/micro-trips/**` e `src/app/api/places`, com `requireUser()` e a checagem de `Origin` das rotas de escrita (`apiRoute`).
- [x] Repositórios de micro viagens (memória e Postgres) atrás de `MicroTripsRepository`.
- [x] `ROTEIROS_URL` em `.env.example`.
- [x] `ROTEIROS_URL=https://triply-roteiros.onrender.com` na Vercel (produção e prévia).
- [x] Gravação de paradas e percurso com controle otimista: um percurso calculado para um modo não sobrescreve uma troca de modo ou um roteiro salvo no meio do cálculo.

### Fase 5 — Front
- [x] Item "Micro viagens" na navegação.
- [x] Rotas criadas: `/micro-viagens`, `/micro-viagens/nova`, `/micro-viagens/[id]`.
- [x] Telas: lista, criação, detalhe (mapa, busca de lugares com "Tentar de novo", paradas, otimizar, resumo, marcar como realizada).
- [x] Jornada conferida na prévia (desktop) pelo `cliente-simulado`: criar, buscar lugares, salvar, otimizar (16,7 km → 9,6 km), trocar o modo, marcar como realizada, descartar alterações e excluir.
- [ ] Conferir o layout no celular (375 px): o `cliente-simulado` não conseguiu redimensionar o navegador.

### Fase 6 — Deploy e verificação
- [x] Serviço `triply-roteiros` criado no Render à mão: **New Web Service → Public Git Repository → Root Directory `roteiros`, Docker, Virginia (US East), plano Free**, health check `/health`. `curl https://triply-roteiros.onrender.com/health` → `{"status":"ok"}`.
- [ ] Depois do merge: trocar a branch do serviço no Render de `feat/parte-2` para `main`. Repositório público não tem auto-deploy no Render: a cada mudança em `roteiros/`, use **Manual Deploy → Deploy latest commit**.
- [x] Projeto da Vercel ligado ao GitHub: push na `main` publica em produção; as outras branches ganham prévia.
- [x] URL real do Render no README, em `docs/API.md` e no guia.
- [x] Atualizar README (tabela de requisitos: banco, Java, micro viagens), `/sobre` (diagrama com o serviço Java) e o guia de estudo.
- [ ] Depois do merge: conferir a jornada das micro viagens em produção (criar, buscar lugar, salvar paradas, otimizar, marcar como realizada).
- [ ] Ensaiar a apresentação: abrir `/micro-viagens` (ou o `/health` do Render) alguns minutos antes, porque o plano gratuito "dorme" e a primeira chamada pode levar perto de 1 minuto.

---

## Riscos (como ficaram)

| Risco | Como foi tratado |
|---|---|
| Render gratuito "dorme" e demora a acordar | Prazos longos no cliente, `after()` acordando o motor, salvar paradas sem depender dele, mensagem clara no `502` e aquecer antes da apresentação |
| Drizzle e Flyway mexendo no mesmo banco | Não existe mais: o Java não usa banco |
| Limite de uso do Photon público | Debounce no front, cache de 10 min no Java, busca restrita à cidade e `User-Agent` identificado |
| Ninguém do grupo com Java instalado | JDK 21 via Homebrew; o Maven Wrapper dispensa instalar o Maven; o Render compila pelo `Dockerfile` |
| Professor exigir algo específico do módulo Java | Ainda vale confirmar (decisão 1) |
