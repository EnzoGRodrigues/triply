# triply-roteiros

Motor de roteiros das **micro viagens** do Triply (passeios dentro de uma cidade, ex.: um dia em
São Paulo com paradas MASP → Ibirapuera → Liberdade). É um serviço Java **stateless** (sem banco e
sem autenticação): o back-end Next chama este serviço, servidor a servidor, para

1. calcular o percurso de uma lista de paradas;
2. otimizar a ordem das paradas;
3. buscar lugares perto do centro da cidade (Photon / OpenStreetMap).

Stack: Java 21, Spring Boot 3.5 (`web` + `validation`), Maven Wrapper. Roda no Render (Docker, plano gratuito).

## Estrutura do código

O código segue a separação em camadas (pacote `app.triply.roteiros`):

```text
src/main/java/app/triply/roteiros/
├── RoteirosApplication.java
├── controller/   recebe as requisições HTTP e devolve JSON (RouteController, PlacesController, HealthController)
├── dto/          formato do JSON que entra e sai (RouteRequest, StopRequest, OptimizeResponse, PlacesResponse)
├── model/        dados do domínio (Stop, Leg, RouteSummary, TravelMode, Place)
├── service/      regras de negócio: distância, tempo, otimização e busca com cache
│                 (Distances, RouteCalculator, RouteOptimizer, PlaceSearchService, PlacesCache)
├── client/       chamada à API externa Photon (PhotonClient, PhotonParser, PlaceCategories)
├── config/       configuração do RestClient do Photon (PhotonConfig)
└── exceptions/   erros no formato da API do Triply (ApiException, ApiExceptionHandler, ApiErrorResponse,
                  FallbackErrorController)
```

O fluxo de uma requisição é sempre `controller` → `service` → (`client`, quando precisa do Photon), com os
dados passando como `dto` na borda e como `model` dentro do serviço. Os testes (`src/test`) seguem os
mesmos pacotes.

## Como rodar

```bash
cd roteiros
export JAVA_HOME=/opt/homebrew/opt/openjdk@21   # qualquer JDK 21
./mvnw spring-boot:run                          # sobe em http://localhost:8080
./mvnw test                                     # testes (sem rede)
```

### Variáveis de ambiente

| Variável     | Padrão                      | Uso                                   |
|--------------|-----------------------------|---------------------------------------|
| `PORT`       | `8080`                      | Porta HTTP (o Render define).         |
| `PHOTON_URL` | `https://photon.komoot.io`  | Base da API do Photon (busca de lugares). |

## Endpoints

JSON em camelCase. `distanceKm` sai arredondado a 2 casas; minutos são inteiros.

### `GET /health`

```bash
curl http://localhost:8080/health
# {"status":"ok"}
```

### `POST /v1/route/summary`

Percurso na ordem recebida. Body: `mode` (`a_pe`, `bicicleta`, `transporte_publico` ou `carro`) e
`stops` (1 a 25 paradas; latitude −90..90, longitude −180..180, `durationMinutes` 0..720).

```bash
curl -X POST http://localhost:8080/v1/route/summary -H 'Content-Type: application/json' -d '{
  "mode": "a_pe",
  "stops": [
    {"latitude": -23.5614, "longitude": -46.6559, "durationMinutes": 90},
    {"latitude": -23.5558, "longitude": -46.6339, "durationMinutes": 60},
    {"latitude": -23.5874, "longitude": -46.6576, "durationMinutes": 120}
  ]}'
# {"legs":[{"distanceKm":3.03,"minutes":40},{"distanceKm":5.54,"minutes":74}],
#  "distanceKm":8.57,"travelMinutes":114,"visitMinutes":270,"totalMinutes":384}
```

`legs` tem n−1 itens (trecho i = da parada i para a i+1). `travelMinutes` e `distanceKm` são a
soma dos trechos; `visitMinutes` é a soma de `durationMinutes`; `totalMinutes = travelMinutes + visitMinutes`.

### `POST /v1/route/optimize`

Mesmo body. Devolve a nova ordem (permutação dos índices recebidos) e o resumo já nessa ordem.
A primeira parada é fixa (`order[0] == 0`, ponto de partida); a última é livre (percurso aberto,
sem voltar ao início).

```bash
curl -X POST http://localhost:8080/v1/route/optimize -H 'Content-Type: application/json' -d '{ ...mesmo body... }'
# {"order":[0,1,2],"summary":{"legs":[...],"distanceKm":8.57,"travelMinutes":114,"visitMinutes":270,"totalMinutes":384}}
# (a Liberdade fica mais perto do MASP que o Ibirapuera, então a ordem recebida já era a melhor)
```

Algoritmo: vizinho mais próximo a partir da parada 0, seguido de 2-opt (caminho aberto, parada 0
fixa) até não melhorar. O 2-opt também roda a partir da ordem recebida e fica a melhor das duas,
então o resultado nunca é pior que a ordem original. Determinístico (empates vão para o menor índice).
O custo é a distância, não o tempo.

### `GET /v1/places?q=&lat=&lon=&limit=`

`q` obrigatório (2 a 100 caracteres, depois do trim), `lat`/`lon` obrigatórios (centro da cidade),
`limit` 1..15 (padrão 8).

```bash
curl 'http://localhost:8080/v1/places?q=museu%20de%20arte&lat=-23.55&lon=-46.63&limit=3'
# {"results":[{"id":"W1370081491","name":"Museu de Arte de São Paulo",
#   "address":"Av. Paulista, 1578 - Bela Vista","category":"Museu",
#   "latitude":-23.5614984,"longitude":-46.6559642}, ...]}
```

- Consulta o Photon (`/api/`) restrito a uma caixa de ±0,35° em volta de `lat`/`lon` (região da cidade).
- `id` = tipo + id do OSM (ex.: `N12345`); `address` = "rua, número - bairro" com o que existir
  (ou `null`); `category` = tradução pt-BR do tipo do OSM (ou `null`). Sem nome ou repetidos são descartados.
- Cache em memória de 10 min (até 500 buscas), chave = `q` em minúsculas + lat/lon com 2 casas + `limit`.
- Timeout de 15 s (a instância pública do Photon chega a levar 10–13 s em buscas com várias palavras, e no plano gratuito do Render, com 0,1 CPU, a primeira conexão TLS já leva ~5 s). Se o Photon falhar, responde `502 EXTERNAL_API_ERROR`.

## Constantes de cálculo

Não há roteamento por ruas: a distância é uma estimativa.

| Constante | Valor |
|---|---|
| Distância do trecho | Haversine (raio da Terra 6371 km) × **1,3** (fator de desvio urbano: ruas não são linha reta) |
| `a_pe` | 4,5 km/h |
| `bicicleta` | 14 km/h |
| `transporte_publico` | 18 km/h **+ 6 min** de espera por trecho |
| `carro` | 22 km/h **+ 3 min** por trecho (estacionar) |
| Mesmo lugar | trecho < 0,05 km → 0 min, sem acréscimo |

Minutos do trecho = arredonda(distância ÷ velocidade × 60 + acréscimo).

## Erros

Mesmo formato da API do Next:

```json
{"error": {"code": "VALIDATION_ERROR", "message": "Confira os dados enviados.",
           "fields": {"stops": "Envie de 1 a 25 paradas."}}}
```

| Status | `code` | Quando |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Campo inválido ou ausente, JSON malformado, modo desconhecido (`fields` diz qual) |
| 404 | `NOT_FOUND` | Rota inexistente |
| 405 / 415 | `VALIDATION_ERROR` | Método HTTP errado / corpo sem `Content-Type: application/json` |
| 502 | `EXTERNAL_API_ERROR` | Photon fora do ar, com erro ou resposta inválida |
| 500 | `INTERNAL_ERROR` | Qualquer outro erro (logado no servidor, sem stack trace na resposta) |

## Deploy no Render

O `render.yaml` na raiz do repositório é um Blueprint: web service `triply-roteiros`,
`runtime: docker`, `rootDir: roteiros`, plano gratuito, health check em `/health`, deploy a cada
commit que mexa em `roteiros/**`. No painel do Render: **New → Blueprint** e escolha o repositório.

O `Dockerfile` é multi-stage: compila com o JDK 21 (`./mvnw package`) e roda só com o JRE, com
usuário sem privilégios e flags para caber nos 512 MB do plano gratuito
(`-XX:MaxRAMPercentage=75 -XX:+UseSerialGC -Xss512k`).

No plano gratuito o serviço "dorme" depois de um tempo sem acesso; a primeira chamada depois disso
demora alguns segundos.
