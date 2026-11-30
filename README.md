# Triply

**Planeje, viva e registre suas viagens.** O Triply é um web app responsivo em que a pessoa planeja viagens, descobre moeda, cotação e clima do destino e, depois de viajar, registra como foi — o perfil mostra as viagens realizadas e quantas cidades e países já foram visitados. Na parte 2 entraram as **micro viagens**: roteiros de um dia dentro de uma cidade, com mapa, busca de lugares, otimização da ordem das paradas e distância e tempo estimados, calculados por um **serviço em Java**.

Trabalho da disciplina **DSW3 – Desenvolvimento Web 3**. O protótipo original é mobile (Figma); aqui ele foi adaptado para web, *desktop first* e funcionando bem no celular.

| | |
|---|---|
| 🚀 **App no ar (Vercel)** | **https://triply-kappa-sepia.vercel.app** — entre com `enzo@triply.app` / `triply123` · [docs da API](https://triply-kappa-sepia.vercel.app/api-docs) |
| 📘 **Guia do projeto (estudo e apresentação)** | [`docs/guia/`](docs/guia/README.md): como funciona, APIs, conexão front ↔ back, onde os dados ficam e micro viagens + Java |
| ☕ **Motor de roteiros (Java)** | código em [`roteiros/`](roteiros/) · no ar no Render (URL do serviço no Render; ex.: `https://triply-roteiros.onrender.com`) — só o back do Next o chama |
| 📚 **Documentação interativa da API** | [`/api-docs`](http://localhost:3000/api-docs) (OpenAPI 3.1, com "Try it") · spec em [`/api/openapi.json`](http://localhost:3000/api/openapi.json) |
| 📖 **Referência dos endpoints** | [`docs/API.md`](docs/API.md) |
| 🧭 **Arquitetura e APIs externas (página do app)** | [`/sobre`](http://localhost:3000/sobre) |
| 📐 **Especificação do produto** | [`docs/SPEC.md`](docs/SPEC.md) |

*(Os links `localhost` funcionam com o app rodando — veja [Rodando localmente](#rodando-localmente). Em produção, use o domínio da Vercel.)*

## Sumário

- [Requisitos da disciplina atendidos](#requisitos-da-disciplina-atendidos)
- [Telas e funcionalidades](#telas-e-funcionalidades)
- [Stack](#stack)
- [Arquitetura](#arquitetura)
- [Micro viagens e o motor de roteiros (Java)](#micro-viagens-e-o-motor-de-roteiros-java)
- [Rodando localmente](#rodando-localmente)
- [Conta de demonstração](#conta-de-demonstração)
- [API própria](#api-própria)
- [APIs externas consumidas](#apis-externas-consumidas)
- [Deploy (Vercel + Neon + Render)](#deploy-vercel--neon--render)
- [Segurança](#segurança)
- [Estrutura do projeto](#estrutura-do-projeto)
- [Créditos e licenças](#créditos-e-licenças)

---

## Requisitos da disciplina atendidos

| Requisito | Como o Triply atende | Onde ver |
|---|---|---|
| **1. APIs próprias** para o front se comunicar com o back | API REST/JSON em `/api/*` (Next.js route handlers): autenticação por cookie, perfil, CRUD de viagens, conclusão em lote, upload de capa, micro viagens (paradas, otimização) e rotas de destinos e lugares. Contrato de tipos único em [`src/types/api.ts`](src/types/api.ts); erros sempre no mesmo formato (`ApiError`, em pt-BR). **23 operações documentadas em OpenAPI 3.1.** | [`/api-docs`](http://localhost:3000/api-docs) · [`docs/API.md`](docs/API.md) |
| **2. Consumo de API externa (gratuita)** | O **back-end** consome 7 provedores gratuitos — Open-Meteo (geocodificação, previsão e histórico), AwesomeAPI, ExchangeRate-API e Frankfurter (câmbio), Wikipédia e Wikimedia Commons (imagem e créditos) e, pelo serviço Java, o Photon (lugares do OpenStreetMap) — e os expõe ao front só por rotas próprias (`/api/destinations/*`, `/api/places` e enriquecimento automático das viagens). Timeout, cache, *fallback* e tolerância a falhas. | [APIs externas](#apis-externas-consumidas) · `src/server/external/` · `roteiros/` |
| **3. Hospedagem na Vercel** | O app Next.js (páginas e API) roda na Vercel. O serviço Java fica no **Render** (plano gratuito, Docker), porque a Vercel não executa Java. | [Deploy](#deploy-vercel--neon--render) |
| **4. Banco de dados** *(parte 2)* | **PostgreSQL** gerenciado (**Neon**, pelo Marketplace da Vercel) com **Drizzle ORM** e migrações SQL versionadas (`drizzle/0000`–`0002`). Usuários, viagens, micro viagens e paradas persistem entre deploys e instâncias. O banco em memória continua existindo, só para rodar localmente sem instalar nada. | [Rodando localmente](#modo-postgres-o-mesmo-da-produção) · [`docs/guia/04`](docs/guia/04-armazenamento-de-dados.md) |
| **5. Módulo em Java** *(parte 2)* | **`triply-roteiros`** (Java 21 + Spring Boot): motor de roteiros *stateless* que calcula distâncias e tempos, otimiza a ordem das paradas (vizinho mais próximo + 2-opt) e busca lugares no Photon. Testes com JUnit e MockMvc. | [`roteiros/`](roteiros/) · [Micro viagens e Java](#micro-viagens-e-o-motor-de-roteiros-java) |
| **6. Micro viagens** *(parte 2)* | Roteiro de um dia dentro de uma cidade: paradas em ordem, **mapa** (Leaflet + OpenStreetMap), busca de lugares, "Otimizar roteiro" e resumo do percurso por modo (a pé, bicicleta, transporte público, carro). | `/micro-viagens` · [`docs/guia/05`](docs/guia/05-micro-viagens-e-java.md) |

## Telas e funcionalidades

| Rota | Tela | Acesso |
|---|---|---|
| `/login` · `/cadastro` | Entrar e criar conta | público (logado → `/perfil`) |
| `/perfil` | Perfil com estatísticas (cidades e países) e as viagens realizadas | protegido |
| `/viagens/[id]` | Detalhe da viagem realizada: hospedagem, atividades, período, cotação, temperatura, gastos e relato | protegido |
| `/planos` | Planos de viagem (planejadas) | protegido |
| `/planos/novo` · `/planos/[id]` | Planejar e editar viagem — **destino com autocomplete** e painel "Sobre o destino" (bandeira, moeda e cotação, clima, foto) alimentado pelas APIs externas | protegido |
| `/registrar` | Marcar viagens como realizadas, com avaliação, companhia, gastos e relato | protegido |
| `/micro-viagens` | Micro viagens (roteiros de um dia), planejadas e realizadas | protegido |
| `/micro-viagens/nova` | Criar micro viagem: título, cidade (mesmo autocomplete de destinos), data e modo | protegido |
| `/micro-viagens/[id]` | Montar o roteiro: **mapa**, busca de lugares, paradas em ordem, "Otimizar roteiro", resumo (distância e tempo) e marcar como realizada | protegido |
| `/sobre` | Arquitetura, endpoints e APIs externas (útil na apresentação) | público |
| `/api-docs` | Documentação interativa da API | público |

## Stack

| Camada | Escolha |
|---|---|
| Framework | **Next.js 16** (App Router, route handlers, `proxy.ts`, Cache Components), **React 19**, **TypeScript** |
| Estilo | Tailwind CSS v4 (tokens do design system em `src/app/globals.css`), `lucide-react`, `sonner` |
| Banco | **Produção: PostgreSQL** (Neon) + **Drizzle ORM** e `drizzle-kit` para migrações (`DB_DRIVER=postgres`). **Local: banco em memória** por padrão (`DB_DRIVER=memory`; já nasce com os dados de demonstração). Os dois ficam atrás da mesma camada de repositórios. |
| Mapa | **Leaflet** + `react-leaflet`, com *tiles* do OpenStreetMap |
| Motor de roteiros | **Java 21 + Spring Boot 3.5** (Web, Validation), Maven Wrapper, JUnit/MockMvc, imagem Docker (pasta `roteiros/`) |
| Validação | **zod v4** |
| Autenticação | e-mail + senha com **bcryptjs**; sessão em **JWT** (`jose`, HS256) num cookie `httpOnly` |
| Datas | `date-fns` |
| Documentação da API | **OpenAPI 3.1** + Scalar API Reference (CDN, versão fixa com SRI) |
| Hospedagem | **Vercel** (Next.js) · **Neon** (PostgreSQL) · **Render** (serviço Java) |

## Arquitetura

```mermaid
flowchart LR
  subgraph Browser["Navegador"]
    UI["Páginas React<br/>(App Router)"]
  end

  subgraph Vercel["Next.js 16 na Vercel"]
    PX["proxy.ts<br/>protege as páginas (JWT)"]
    API["/api/* — route handlers<br/>validação zod · erros ApiError"]
    SVC["src/server<br/>auth · viagens · micro viagens · insights"]
  end

  DB[("PostgreSQL — Neon<br/>Drizzle ORM<br/>(local: memória)")]

  subgraph Render["Render (plano gratuito)"]
    JV["triply-roteiros<br/>Java 21 + Spring Boot<br/>stateless: sem banco, sem segredo"]
  end

  subgraph EXT["APIs externas gratuitas — só o back-end chama"]
    OM["Open-Meteo<br/>geocoding · previsão · histórico"]
    FX["Câmbio<br/>AwesomeAPI → ExchangeRate-API → Frankfurter"]
    WK["Wikipédia + Commons<br/>foto, autor e licença"]
    ST["world-countries (dataset local)<br/>+ flagcdn (bandeira)"]
  end

  PH["Photon (komoot)<br/>lugares do OpenStreetMap"]

  OSM["Tiles do OpenStreetMap<br/>(imagens do mapa)"]

  UI -- "páginas" --> PX
  UI -- "fetch JSON + cookie" --> API
  UI -. "img (Leaflet)" .-> OSM
  API --> SVC
  SVC -- "repositórios" --> DB
  SVC -- "timeout 5 s · cache · fallback · erro vira null" --> EXT
  SVC -- "ROTEIROS_URL · JSON servidor a servidor" --> JV
  JV -- "timeout 5 s · cache 10 min" --> PH
```

**Fluxo "planejar uma viagem"** — onde as APIs próprias e as externas se encontram:

```mermaid
sequenceDiagram
  actor U as Usuária
  participant F as Front (React)
  participant A as API do Triply
  participant X as APIs externas

  U->>F: digita "Bali"
  F->>A: GET /api/destinations/search?q=Bali
  A->>X: Open-Meteo Geocoding
  X-->>A: cidades, estados, países, lat/lon
  A-->>F: { results: [{ label, latitude, ... }] }
  U->>F: escolhe o destino e as datas
  F->>A: GET /api/destinations/insights?...
  par câmbio
    A->>X: AwesomeAPI (→ fallbacks)
  and clima
    A->>X: Open-Meteo Forecast/Archive
  and foto
    A->>X: Wikipédia + Commons
  end
  Note over A,X: cada bloco falha sozinho (vira null)
  A-->>F: { country, currency, climate, image }
  U->>F: Salvar
  F->>A: POST /api/trips
  A->>A: completa moeda, clima e capa se vierem vazios
  A-->>F: 201 { trip }
```

Decisões que valem citar na apresentação:

- **O front nunca chama API de terceiros** — tudo passa pelo back, que padroniza o formato, esconde detalhes (e eventuais chaves) e aplica cache/timeout. (Exceção consciente: as *imagens* — fotos, bandeiras e os tiles do mapa — o navegador carrega direto pela URL.)
- **O front também nunca chama o Java:** o Next confere a sessão e fala com o motor de roteiros servidor a servidor. O Java é *stateless* — não tem banco nem segredo; quem guarda as micro viagens é o Next.
- **Falha de API externa nunca derruba nada:** cada bloco do `insights` vira `null` isoladamente e salvar uma viagem não depende de nenhuma API externa.
- **Camada de repositórios** (`src/db`): os serviços falam só com interfaces (`UsersRepository`, `TripsRepository`, `MicroTripsRepository`, `LoginAttemptsRepository`); `DB_DRIVER` escolhe a implementação — memória ou Postgres/Drizzle — sem mudar uma linha dos serviços nem as respostas da API. Só `src/db/postgres/**` importa Drizzle/`pg` (o ESLint garante).
- **Isolamento por usuário:** toda consulta filtra pelo `user_id` da sessão; recurso de outro usuário responde `404`.
- **Contrato único** (`src/types/api.ts`) compartilhado por front e back; a especificação OpenAPI é conferida contra as rotas e os schemas zod reais (`npm run docs:check`).

## Micro viagens e o motor de roteiros (Java)

Uma **micro viagem** é um roteiro de um dia dentro de uma cidade ("Um dia na Paulista"): título, cidade, data, **modo** (a pé, bicicleta, transporte público ou carro) e uma lista de **paradas** em ordem. É uma entidade própria (`micro_trips` + `micro_trip_stops`), independente das viagens.

```mermaid
sequenceDiagram
  actor U as Usuária
  participant F as Front (React)
  participant N as API do Triply (Next)
  participant J as Motor de roteiros (Java)
  participant P as Photon (OSM)
  participant DB as PostgreSQL

  U->>F: digita "MASP"
  F->>N: GET /api/places?q=MASP&lat&lon
  N->>J: GET /v1/places
  J->>P: busca perto do centro da cidade
  P-->>J: lugares (GeoJSON)
  J-->>N: nome, endereço, categoria em pt-BR
  N-->>F: { results }
  U->>F: adiciona paradas e salva
  F->>N: PUT /api/micro-trips/{id}/stops
  N->>J: POST /v1/route/summary (modo + paradas)
  J-->>N: trechos e totais
  N->>DB: grava paradas + percurso
  N-->>F: 200 { microTrip }
  U->>F: Otimizar roteiro
  F->>N: POST /api/micro-trips/{id}/optimize
  N->>J: POST /v1/route/optimize
  J-->>N: nova ordem + percurso
  N->>DB: grava a nova ordem
  N-->>F: 200 { microTrip }
```

- **Motor de roteiros** (`roteiros/`, serviço `triply-roteiros`): Java 21 + Spring Boot, **sem banco e sem segredo**. Endpoints internos: `POST /v1/route/summary`, `POST /v1/route/optimize`, `GET /v1/places` e `GET /health` (contrato em [`docs/API.md`](docs/API.md#serviço-java-triply-roteiros)).
- **Distância:** Haversine (linha reta na esfera) × **1,3** de desvio urbano — é uma estimativa, sem roteamento por ruas. **Tempo:** a pé 4,5 km/h · bicicleta 14 km/h · transporte público 18 km/h + 6 min de espera por trecho · carro 22 km/h + 3 min por trecho, mais o tempo previsto em cada parada.
- **Otimização:** a primeira parada fica fixa (é a partida); **vizinho mais próximo** + melhoria **2-opt** sobre a distância. O resultado nunca é pior que a ordem atual.
- **Se o Java estiver fora do ar:** as micro viagens continuam funcionando — as paradas são salvas sem percurso (`route: null`); só "Otimizar" e a busca de lugares mostram erro (`502`, com a mensagem de que o motor pode levar até 1 minuto para acordar).
- **Render gratuito "dorme"** depois de ~15 min sem uso e leva perto de 1 minuto para acordar. Para disfarçar, as rotas `GET`/`POST` das micro viagens disparam um `GET /health` no motor **depois de responder** (`after()` do Next), e os prazos do cliente (`src/server/micro-trips/engine.ts`) são longos: 25 s para percurso, 12 s para a busca.

Explicação para estudo (algoritmo com exemplo, perguntas prováveis): [`docs/guia/05-micro-viagens-e-java.md`](docs/guia/05-micro-viagens-e-java.md).

## Rodando localmente

**Pré-requisito:** Node.js 20.9+ (testado com 22). **Por padrão não há nenhum banco para instalar ou configurar** — o app usa um banco em memória, que já nasce com os dados de demonstração. O serviço Java é opcional (veja [abaixo](#motor-de-roteiros-java-opcional)).

```bash
# 1. dependências
npm install

# 2. segredo da sessão (único valor obrigatório)
cp .env.example .env.local
# edite .env.local e troque JWT_SECRET por uma string aleatória com 32+ caracteres
# (ex.: openssl rand -base64 48). O DATABASE_URL de exemplo é ignorado no modo memória.

# 3. servidor de desenvolvimento
npm run dev          # http://localhost:3000
```

Ao subir, o log mostra qual banco está ativo:

```text
[db] banco em memória — os dados voltam ao estado inicial quando o servidor reinicia
```

Entre com a [conta de demonstração](#conta-de-demonstração) e use o app normalmente. **No modo memória, os dados criados (contas, viagens, micro viagens, capas) ficam só na memória do servidor**: reiniciar o `npm run dev` volta tudo ao estado inicial (as 6 contas de demonstração, cada uma com as suas 7 viagens e 2 micro viagens).

### Modo Postgres (o mesmo da produção)

Para usar o PostgreSQL no lugar da memória:

```bash
# banco local (exemplo com Homebrew no macOS; precisa do PostgreSQL 13+)
brew install postgresql@17 && brew services start postgresql@17
createdb triply

# em .env.local, além do JWT_SECRET:
#   DB_DRIVER=postgres
#   DATABASE_URL=postgres://SEU_USUARIO@localhost:5432/triply

npm run db:migrate   # cria as tabelas (0000_init, 0001_login_attempts, 0002_micro_trips)
npm run db:seed      # grava as 6 contas demo (mesmos dados e ids do modo memória)
npm run dev          # o log passa a mostrar: [db] PostgreSQL (...) — os dados são persistentes
```

### Motor de roteiros (Java, opcional)

Sem ele, as micro viagens **funcionam**, mas sem percurso (distância e tempo), sem "Otimizar roteiro" e sem a busca de lugares. Para subir localmente (precisa do **JDK 21**, ex.: `brew install openjdk@21`; o Maven vem no *wrapper*):

```bash
cd roteiros && JAVA_HOME=/opt/homebrew/opt/openjdk@21 ./mvnw spring-boot:run   # http://localhost:8080
curl -s http://localhost:8080/health                                              # {"status":"ok"}
```

O Next procura o motor em `ROTEIROS_URL` (padrão `http://localhost:8080`, então localmente não é preciso configurar nada). Testes do serviço: `cd roteiros && JAVA_HOME=/opt/homebrew/opt/openjdk@21 ./mvnw test`.

| Variável | Para quê |
|---|---|
| `JWT_SECRET` | Segredo que assina a sessão (HS256). **Obrigatório, mínimo de 32 caracteres**; sem ele a API não inicia sessões. |
| `DB_DRIVER` | `memory` (padrão, quando ausente) ou `postgres`. Qualquer outro valor derruba a subida com uma mensagem clara. |
| `DATABASE_URL` | Só no modo `postgres`: conexão do app. Na Vercel/Neon, use a URL **pooled**. |
| `DATABASE_URL_UNPOOLED` *(opcional)* | Só no modo `postgres`: conexão direta, usada pelas migrações (`drizzle-kit`) quando existir. |
| `ROTEIROS_URL` *(opcional)* | URL do motor de roteiros (serviço Java). Padrão: `http://localhost:8080`. Em produção, a URL do serviço no Render (ex.: `https://triply-roteiros.onrender.com`). Não é segredo. |

Nenhuma das APIs externas exige chave, e o serviço Java não tem variável secreta.

| Script | O que faz |
|---|---|
| `npm run dev` / `build` / `start` | Servidor de desenvolvimento, build e servidor de produção |
| `npm run lint` | ESLint |
| `npm run docs:check` | Confere a spec OpenAPI contra as rotas e os schemas zod |
| `npm run db:generate` | *(modo Postgres)* Gera uma migração SQL a partir de `src/db/postgres/schema.ts` |
| `npm run db:migrate` | *(modo Postgres)* Aplica as migrações em `drizzle/` |
| `npm run db:seed` | *(modo Postgres)* Recria as 6 contas de demonstração, com as viagens e as micro viagens de cada uma (idempotente) |
| `npm run db:studio` | *(modo Postgres)* Abre o Drizzle Studio (navegador de dados) |

Os scripts `db:*` só valem para o modo Postgres; no modo memória não há nada para migrar nem semear.

## Conta de demonstração

São 6 contas fixas, todas com a **mesma senha** (`triply123`, pública — é só demonstração):

| Nome | E-mail | Senha |
|---|---|---|
| Enzo Rodrigues | `enzo@triply.app` | `triply123` |
| Tabata | `tabata@triply.app` | `triply123` |
| Pietra | `pietra@triply.app` | `triply123` |
| Vitor | `vitor@triply.app` | `triply123` |
| Wesley | `wesley@triply.app` | `triply123` |
| Adilson | `adilson@triply.app` | `triply123` |

**Cada conta tem a sua própria cópia das 7 viagens de demonstração** — **2 realizadas** (Espanha e França) e **5 planejadas** (Maragogi, México/Tulum, Indonésia/Bali, Barra Grande e Natal), com as fotos de capa do Wikimedia Commons — **e de 2 micro viagens em São Paulo**: "Um dia na Paulista" (planejada, a pé, 5 paradas fora da melhor ordem, para mostrar o "Otimizar roteiro") e "Centro histórico de São Paulo" (realizada, transporte público, 5 paradas). Assim qualquer pessoa do grupo pode apresentar pela própria conta, e o que uma conta edita, conclui ou apaga **não aparece nas outras** (uma conta nunca enxerga as viagens de outra: acessar o id alheio responde "não encontrada").

Os dados estão em `src/db/seed-data.ts`, com **ids fixos**: no modo memória o banco se popula sozinho no primeiro acesso; no modo Postgres, `npm run db:seed` grava exatamente os mesmos registros. Como os ids não mudam, a sessão de cada conta e links como `/viagens/<id>` continuam válidos depois de um reinício. Os ids das viagens do Enzo são fixos no código; os das outras contas são derivados de forma determinística (SHA-256 do usuário + viagem, em formato UUID v4), então também nunca mudam. Esses e-mails já existem no seed: tentar se cadastrar com um deles responde "e-mail já cadastrado".

## API própria

- **Documentação interativa:** abra [`/api-docs`](http://localhost:3000/api-docs), execute `POST /api/auth/login` com a conta demo e experimente as demais rotas — o navegador reenvia o cookie sozinho (mesma origem).
- **Especificação OpenAPI 3.1:** [`/api/openapi.json`](http://localhost:3000/api/openapi.json) (importável no Postman, Insomnia etc.).
- **Referência com exemplos `curl`:** [`docs/API.md`](docs/API.md).

| Grupo | Endpoints |
|---|---|
| Autenticação | `POST /api/auth/register` · `POST /api/auth/login` · `POST /api/auth/logout` · `GET /api/auth/me` |
| Perfil | `GET /api/profile` |
| Viagens | `GET·POST /api/trips` · `GET·PATCH·DELETE /api/trips/{id}` · `POST /api/trips/complete` · `GET /api/trips/{id}/cover` |
| Micro viagens | `GET·POST /api/micro-trips` · `GET·PATCH·DELETE /api/micro-trips/{id}` · `PUT /api/micro-trips/{id}/stops` · `POST /api/micro-trips/{id}/optimize` · `GET /api/places` |
| Destinos / APIs externas | `GET /api/destinations/search` · `GET /api/destinations/insights` |

Teste rápido:

```bash
curl -s -c c.txt -X POST http://localhost:3000/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"enzo@triply.app","password":"triply123"}'
curl -s -b c.txt http://localhost:3000/api/profile
curl -s -b c.txt "http://localhost:3000/api/destinations/search?q=Bali"
curl -s -b c.txt http://localhost:3000/api/micro-trips
```

## APIs externas consumidas

Todas **gratuitas, sem chave**, chamadas **apenas pelos servidores**: o back Next (`src/server/external/`) e, no caso do Photon, o serviço Java (`roteiros/`).

| Serviço | Para quê | Cache | Licença / atribuição |
|---|---|---|---|
| [Open-Meteo Geocoding](https://open-meteo.com/en/docs/geocoding-api) | Autocomplete de destinos (cidade, estado, país, coordenadas) | 7 dias | Dados sob **CC BY 4.0**; uso gratuito não comercial (limite de ~10.000 chamadas/dia) |
| [Open-Meteo Forecast](https://open-meteo.com/en/docs) | Temperatura prevista (período todo em até 16 dias) | 3 h | **CC BY 4.0** — exibimos "Dados meteorológicos: Open-Meteo (CC BY 4.0)" |
| [Open-Meteo Archive](https://open-meteo.com/en/docs/historical-weather-api) | Temperatura histórica (mesmas datas de um ano anterior) | 30 dias | **CC BY 4.0** |
| [AwesomeAPI](https://docs.awesomeapi.com.br/api-de-moedas) | Cotação moeda → R$ (fonte primária) | 1 h | Uso gratuito |
| [ExchangeRate-API](https://www.exchangerate-api.com) (*open access*) | Cotação — 1º *fallback* (cobre moedas que a AwesomeAPI não tem, como IDR) | 1 h | **Atribuição obrigatória**: exibimos "Cotações por ExchangeRate-API" com link ([termos](https://www.exchangerate-api.com/terms)) |
| [Frankfurter](https://frankfurter.dev) | Cotação — 2º *fallback* (dados do Banco Central Europeu) | 1 h | Gratuito e de código aberto |
| [Wikipédia / MediaWiki API](https://www.mediawiki.org/wiki/API:Main_page) | Foto de capa sugerida do destino | 7 dias | Conteúdo sob CC BY-SA |
| [Wikimedia Commons](https://commons.wikimedia.org) | Autor e licença de cada foto | 30 dias | Cada foto é **CC BY / CC BY-SA**; mostramos autor, licença e link (exigido pela licença) |
| [flagcdn](https://flagcdn.com) | Bandeira do país | — | Uso gratuito |
| [`world-countries`](https://www.npmjs.com/package/world-countries) (npm) | Nome do país em português e moeda principal — dataset estático, sem rede (a REST Countries v3.1 foi desativada) | — | **ODbL 1.0** |
| [Photon](https://photon.komoot.io) (komoot) | Busca de lugares para as paradas das micro viagens, restrita à região da cidade. **Chamado pelo serviço Java**, exposto ao front por `GET /api/places` | 10 min (memória do Java) | Dados **© colaboradores do OpenStreetMap, ODbL**; uso justo do servidor público (`User-Agent` identificado) |
| [OpenStreetMap — tiles](https://www.openstreetmap.org/copyright) | Mapa das micro viagens (Leaflet). **Exceção:** o navegador carrega os tiles direto, como imagens | cache HTTP do navegador | **© OpenStreetMap** (ODbL), atribuição exibida no mapa; [política de uso dos tiles](https://operations.osmfoundation.org/policies/tiles/) |

**Resiliência** (`src/server/external/http.ts` e `cache.ts`): timeout de 5 s por chamada · `User-Agent: Triply/1.0 (projeto academico DSW3)` · cache em **duas camadas** — memória (rápida, junta chamadas simultâneas iguais) e **Data Cache do Next**, persistente e compartilhado entre instâncias e deploys (só respostas bem-sucedidas são guardadas; assim, ensaiar a demonstração uma vez já deixa fotos e cotações "aquecidas" e poupa o limite de requisições da Wikimedia) · pausa automática do serviço que responde `429` (respeitando `Retry-After`) · cadeia de *fallback* no câmbio (AwesomeAPI → ExchangeRate-API → Frankfurter) · **qualquer erro vira `null`**, nunca exceção.

**Enriquecimento automático:** ao criar ou editar uma viagem de destino geolocalizado, o back completa moeda/cotação, temperatura média do período e capa (Wikipédia) quando vierem vazias — sem nunca impedir o salvamento. Detalhes em [`docs/API.md`](docs/API.md#enriquecimento-automático-de-viagens).

## Deploy (Vercel + Neon + Render)

São três peças: o **app Next.js na Vercel**, o **PostgreSQL no Neon** (instalado pelo Marketplace da Vercel) e o **serviço Java no Render**. A ordem abaixo evita deploy apontando para algo que ainda não existe.

### 1. Banco — PostgreSQL (Neon via Marketplace)

1. **Neon:** instale a integração **Neon** pelo Marketplace da Vercel ([vercel.com/marketplace/neon](https://vercel.com/marketplace/neon)), escolha a região (de preferência a mesma das funções) e conecte ao projeto. A integração injeta as variáveis no projeto — confira em **Settings → Environment Variables** (os nomes podem variar entre versões da integração; o que importa é ter uma URL *pooled* e uma direta):
   - `DATABASE_URL` — conexão **pooled** (usada pelo app; o pool `pg` já é pequeno, `max: 5` em produção);
   - `DATABASE_URL_UNPOOLED` — conexão **direta** (usada nas migrações).
2. **Migrar o banco (do seu computador):** a migração **não** roda no build, para um deploy nunca alterar o banco sozinho. Copie o valor de `DATABASE_URL_UNPOOLED` (em **Settings → Environment Variables**) e rode, só na sessão do terminal — nunca grave essa URL em arquivo versionado:

   ```bash
   DATABASE_URL_UNPOOLED='postgres://…neon.tech/…?sslmode=require' npm run db:migrate
   ```

   Repita o comando sempre que houver uma migração nova em `drizzle/` (a da parte 2 é a `0002_micro_trips.sql`).
3. **Dados de demonstração:**

   ```bash
   DATABASE_URL='postgres://…neon.tech/…?sslmode=require' npm run db:seed
   ```

### 2. Motor de roteiros — Render (plano gratuito)

O serviço não tem banco nem segredo: basta criar o *web service*.

- **Pelo Blueprint (recomendado):** no Render, **New → Blueprint**, escolha o repositório. O [`render.yaml`](render.yaml) da raiz já descreve tudo: serviço `triply-roteiros`, `runtime: docker`, `rootDir: roteiros`, plano `free`, *health check* em `/health`, deploy a cada commit que mexa em `roteiros/**` e `PHOTON_URL=https://photon.komoot.io`.
- **Ou à mão:** **New → Web Service → Public Git Repository** (cole a URL do repositório), **Root Directory** `roteiros`, **Runtime** Docker (usa `roteiros/Dockerfile`), **Instance Type** Free, **Health Check Path** `/health`.

O primeiro build leva alguns minutos (baixa as dependências do Maven). Confira com `curl https://triply-roteiros.onrender.com/health` (troque pela URL do serviço no Render) → `{"status":"ok"}`.

### 3. App — Vercel

1. **Repositório:** na Vercel, **Add New → Project → Import** o repositório. O *framework preset* (Next.js) e o comando de build (`next build`) são detectados automaticamente.
2. **Variáveis** (**Settings → Environment Variables**, todos os ambientes):
   - `JWT_SECRET` — valor aleatório de 32+ caracteres (`openssl rand -base64 48`);
   - `DB_DRIVER=postgres` (as `DATABASE_URL*` já vieram da integração Neon);
   - `ROTEIROS_URL` — a URL do serviço no Render (ex.: `https://triply-roteiros.onrender.com`, sem barra no fim).
3. **Deploy:** faça `git push` (ou **Redeploy** no painel) — variável nova só vale num deploy novo. O log de subida deve dizer `[db] PostgreSQL (...)`. Abra `https://<seu-projeto>.vercel.app/api-docs` e entre com a conta demo (`enzo@triply.app` / `triply123`).

### Alternativa: rodar na Vercel em modo memória

Sem definir `DB_DRIVER`, o app usa o banco em memória (foi assim na parte 1). **Nesse modo**, os dados criados no app (contas novas, viagens, micro viagens, capas enviadas, tentativas de login) **somem** quando a instância serverless é reiniciada ou reciclada (*cold start*), a cada novo deploy e quando o tráfego cai em outra instância (cada uma tem a sua memória). Só os dados de demonstração, com ids fixos, reaparecem iguais. Com `DB_DRIVER=postgres` nada disso acontece.

### Pontos de atenção

- **Render gratuito "dorme"** depois de ~15 min sem uso e a primeira chamada leva perto de 1 minuto. **Antes de apresentar**, abra `/micro-viagens` (a rota acorda o serviço) ou chame `/health` do serviço uns minutos antes. Se ele estiver acordando, as paradas são salvas sem percurso e "Otimizar" pede para tentar de novo em instantes.
- **Limite de 4,5 MB por requisição** no plano Hobby da Vercel: o front redimensiona a capa para no máximo 1280 px (JPEG) antes do upload, e a API aceita imagens de até 2 MB. (No banco em memória, cada capa enviada ocupa memória da instância.)
- **SSL (modo Postgres):** a URL do Neon traz `sslmode=require`; o app detecta e conecta com SSL (veja `src/db/postgres/connection.ts`). Localmente não é necessário.
- **Cookie `Secure`:** em produção a sessão só trafega por HTTPS (a Vercel já serve em HTTPS).
- **Cache das APIs externas:** além da memória de cada instância, as respostas bem-sucedidas ficam no Data Cache do Next (compartilhado entre instâncias e deploys). **Ensaie a apresentação uma vez** antes da demonstração: as buscas, fotos e cotações usadas ficam aquecidas e a Wikimedia (que limita IPs compartilhados da Vercel) não é consultada de novo.

## Segurança

- Senhas com **bcrypt** (custo 10); o hash nunca aparece em respostas. E-mail normalizado (`trim` + minúsculas; único na memória e no Postgres, onde há também uma restrição no banco). O login não revela qual dos campos estava errado.
- **Limite de tentativas de login:** mais de 10 falhas em 15 minutos (por e-mail+IP; também por IP e por e-mail) respondem `429` com `Retry-After`. O estado fica no repositório de tentativas — no **Postgres** (`login_attempts`) vale para todas as instâncias, o que funciona em *serverless*; no **banco em memória** vale só para a instância e some ao reiniciar. E-mail e IP são guardados só como HMAC.
- **CSRF:** `SameSite=Lax` + métodos de escrita exigem `Content-Type: application/json` e, se o navegador enviar `Origin`, ele precisa ser o próprio host (`403` caso contrário).
- **Cabeçalhos de segurança** em todas as respostas: `X-Frame-Options: DENY`, `frame-ancestors 'none'`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`; `X-Powered-By` removido.
- Sessão em **JWT HS256** (7 dias) num cookie `httpOnly`, `SameSite=Lax`, `Secure` em produção. Sessão inválida, expirada ou de usuário que não existe mais responde `401` **e expira o cookie**.
- Páginas protegidas verificadas em `src/proxy.ts`; a API checa a sessão por conta própria. O parâmetro `?next=` do login só aceita caminhos internos (nunca `//host` nem URL absoluta).
- Toda validação de entrada com **zod** (mensagens em pt-BR); erros inesperados são registrados só no servidor — nunca vazam detalhes ao cliente.
- **Serviço Java sem segredos:** ele não acessa o banco nem conhece usuários — recebe só coordenadas e textos de busca, e a resposta é validada com zod no Next (uma ordem de otimização que não seja uma permutação das paradas é descartada). Quem confere a sessão e o dono da micro viagem é sempre o Next.
- Upload de capa: tipo declarado **e** bytes iniciais conferidos (PNG/JPEG/WebP/GIF, até 2 MB), servido com `nosniff` e cache privado.

## Estrutura do projeto

```text
src/
├─ app/
│  ├─ (auth)/ (app)/ sobre/ api-docs/   # páginas
│  └─ api/                              # route handlers (a API REST)
├─ components/ hooks/ lib/              # front-end
├─ db/                                  # camada de dados: repositórios + 2 implementações
│  ├─ memory/                           #   banco em memória (padrão local)
│  ├─ postgres/                         #   Drizzle + pg (produção)
│  └─ seed-data.ts                      #   6 contas de demonstração + 7 viagens e 2 micro viagens cada (ids fixos)
├─ server/
│  ├─ auth/ users/ trips/               # regras de negócio, schemas zod, serializers
│  ├─ micro-trips/                      # micro viagens + cliente do motor de roteiros (engine.ts)
│  ├─ destinations/                     # insights (junta as APIs externas)
│  ├─ external/                         # clientes: geocoding, câmbio, clima, imagem, países
│  ├─ http/                             # ApiError, respostas, validação, wrapper de rotas
│  └─ openapi/                          # especificação OpenAPI 3.1
├─ proxy.ts                             # proteção das páginas (Next 16: antigo middleware)
└─ types/api.ts                         # contrato front ↔ back
drizzle/                                # migrações SQL (0000_init, 0001_login_attempts, 0002_micro_trips)
scripts/                                # seed e verificação da spec
roteiros/                               # serviço Java (Spring Boot): motor de roteiros
├─ src/main/java/app/triply/roteiros/   #   api/ (controllers) · route/ (distâncias, otimizador) · places/ (Photon)
├─ src/test/                            #   JUnit + MockMvc
└─ Dockerfile                           #   imagem usada no Render
render.yaml                             # Blueprint do Render
docs/                                   # SPEC.md, API.md, guia, pesquisa
```

## Créditos e licenças

- Dados e imagens das APIs acima, conforme a tabela de licenças (Open-Meteo CC BY 4.0, Wikimedia Commons CC BY / CC BY-SA, ExchangeRate-API com atribuição, `world-countries` ODbL 1.0, OpenStreetMap/Photon ODbL).
- Tipografia: **Lexend** e **Roboto** (Google Fonts, licença OFL / Apache 2.0). Ícones: [Lucide](https://lucide.dev) (ISC). Notificações: [Sonner](https://sonner.emilkowal.ski) (MIT).
- Documentação interativa: [Scalar API Reference](https://github.com/scalar/scalar) (MIT), carregada de CDN.
- Mapa: [Leaflet](https://leafletjs.com) (BSD-2-Clause) e [React Leaflet](https://react-leaflet.js.org) (Hippocratic License 2.1); tiles e dados de lugares **© colaboradores do [OpenStreetMap](https://www.openstreetmap.org/copyright)** (ODbL), busca de lugares pelo [Photon](https://photon.komoot.io) (komoot).
- Motor de roteiros: [Spring Boot](https://spring.io/projects/spring-boot) (Apache 2.0).
- Design de referência: protótipo mobile no Figma, adaptado para web.
