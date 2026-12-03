# Micro viagens e o módulo em Java

Este documento explica a principal novidade da parte 2: as **micro viagens** e o **motor de roteiros em Java** que calcula os percursos. Mostra o fluxo de ponta a ponta, as contas por trás da distância e do tempo, o algoritmo de otimização com um exemplo real e as perguntas que o professor provavelmente vai fazer.

## Resumo em 30 segundos

- **Micro viagem** é um roteiro de **um dia dentro de uma cidade** ("Um dia na Paulista"): título, cidade, data, modo (a pé, bicicleta, transporte público ou carro) e **paradas em ordem**. Tem mapa, busca de lugares e o resumo do percurso (distância e tempo). A otimização da ordem existe na API (`POST /api/micro-trips/{id}/optimize`), mas a tela não oferece o botão.
- **Quem calcula** é o serviço Java **`triply-roteiros`** (Java 21 + Spring Boot, pasta [`roteiros/`](../../roteiros/)), hospedado no **Render**. Distância = **Haversine × 1,3**; otimização = **vizinho mais próximo + 2-opt**; busca de lugares = **Photon** (OpenStreetMap).
- **Quem guarda** é o Next, no PostgreSQL (tabelas `micro_trips` e `micro_trip_stops`). O Java é **stateless**: sem banco, sem sessão, sem segredo.
- **O front nunca fala com o Java.** Ele chama `/api/micro-trips/*` e `/api/places`; o Next chama o Java servidor a servidor, pela variável `ROTEIROS_URL`.
- **Se o Java cair**, as micro viagens continuam funcionando: as paradas são salvas sem percurso, e a busca de lugares passa a consultar a Photon direto pelo Next (plano B).

---

## 1. O que é uma micro viagem

A viagem da parte 1 (`trip`) gira em torno de país, moeda, cotação, clima e voo. Quase nada disso faz sentido num passeio pela cidade. Por isso a micro viagem é uma **entidade separada**, independente das viagens:

| Campo | Exemplo | Observação |
|---|---|---|
| `title` | "Um dia na Paulista" | obrigatório |
| `city`, `latitude`, `longitude` | São Paulo, −23,5475, −46,63611 | o **centro da cidade**, vindo do mesmo autocomplete de destinos; centraliza o mapa e restringe a busca de lugares |
| `date` | 2027-03-13 | opcional |
| `mode` | `a_pe` | `a_pe`, `bicicleta`, `transporte_publico` ou `carro` |
| `status` | `planejada` | `planejada` → `realizada` (e pode voltar) |
| `rating` | 5 | 1 a 5 estrelas, só em realizada |
| `stops` | MASP, Parque Trianon... | até 25, em ordem; cada uma com tempo de visita (padrão 60 min) |
| `route` | 4,61 km · 61 min andando | calculado pelo Java e **gravado junto** |

Regras que o servidor garante ([`service.ts`](../../src/server/micro-trips/service.ts)):

- Criar (`POST /api/micro-trips`) gera uma micro viagem planejada **sem paradas**. As paradas vêm depois, numa lista completa (`PUT .../stops`).
- **O percurso é recalculado** ao salvar as paradas e ao trocar o modo (mudar de "a pé" para "bicicleta" muda os tempos, não a distância).
- **Avaliação só em realizada.** Voltar para planejada limpa a data de conclusão e a avaliação.
- **Otimizar exige 3 paradas ou mais** (com 2, só existe uma ordem).
- Cada pessoa só vê as próprias micro viagens: id alheio → `404`, como nas viagens.

**Dados de demonstração:** cada conta tem 2 micro viagens em São Paulo — "Um dia na Paulista" (planejada, a pé, 5 paradas **fora da melhor ordem**, de propósito) e "Centro histórico de São Paulo" (realizada, transporte público, 5 paradas). O percurso delas já vem gravado no seed, para a demonstração não depender do Java estar acordado.

## 2. O fluxo completo: salvar as paradas

O caminho mais importante é o de **salvar as paradas**, porque passa por todas as camadas:

```mermaid
sequenceDiagram
  actor U as Pessoa
  participant F as Front (React)
  participant R as Rota PUT /api/micro-trips/{id}/stops
  participant S as Serviço (service.ts)
  participant E as Cliente do motor (engine.ts)
  participant J as Java: POST /v1/route/summary
  participant D as Repositório (PostgreSQL)

  U->>F: monta a lista e clica para salvar
  F->>R: PUT { stops: [...] } (cookie)
  R->>R: requireUser, Origin, JSON e zod (máx. 25 paradas)
  R->>S: saveMicroTripStops(userId, id, stops)
  S->>D: find(userId, id): é dessa pessoa?
  S->>E: summarizeRoute(modo, paradas)
  E->>J: { mode, stops: [{ latitude, longitude, durationMinutes }] }
  J-->>E: { legs, distanceKm, travelMinutes, visitMinutes, totalMinutes }
  E->>E: valida a resposta com zod (prazo de 25 s)
  E-->>S: resumo (ou null, se o Java falhou)
  S->>S: applySummary: põe cada trecho na sua parada
  S->>D: replaceStops(paradas + percurso), numa transação
  D-->>S: micro viagem atualizada
  S-->>R: registro
  R-->>F: 200 { microTrip }
```

Passo a passo, com os arquivos:

1. **Rota** ([`stops/route.ts`](../../src/app/api/micro-trips/[id]/stops/route.ts)): a mesma receita das outras rotas — `requireUser()`, `parseBody` com o schema zod ([`schemas.ts`](../../src/server/micro-trips/schemas.ts)) e a chamada ao serviço.
2. **Serviço** ([`service.ts`](../../src/server/micro-trips/service.ts)): confere que a micro viagem é da pessoa, completa o tempo de visita padrão (60 min) e pede o percurso ao motor. Com menos de 2 paradas, nem chama o Java.
3. **Cliente do motor** ([`engine.ts`](../../src/server/micro-trips/engine.ts)): faz o `fetch` para `ROTEIROS_URL` + `/v1/route/summary`, com prazo, e **valida a resposta com zod**. Timeout, erro HTTP ou formato estranho viram `null`; ele **nunca lança exceção**.
4. **Java** ([`RouteController.java`](../../roteiros/src/main/java/app/triply/roteiros/controller/RouteController.java)): calcula os trechos e os totais (seção 3) e responde JSON.
5. **De volta ao serviço:** `applySummary` coloca em cada parada o trecho que **chega** nela (`legs[i]` vai da parada *i* para a *i+1*). Se o Java falhou, as paradas são salvas **mesmo assim**, com trechos e percurso `null`.
6. **Repositório:** `replaceStops` troca todas as paradas e o percurso de uma vez, em transação.

Os outros dois caminhos que passam pelo Java:

- **Buscar lugares** — `GET /api/places?q=MASP&lat&lon` → `engine.searchPlaces` → Java `GET /v1/places` → **Photon**. O Java restringe a busca a uma caixa de ±0,35° (~35 km) em volta do centro da cidade, descarta lugares sem nome, traduz a categoria (`museum` → "Museu"), monta o endereço ("Avenida Paulista, 1578 - Bela Vista") e guarda o resultado por 10 minutos. **Plano B:** se o Java falhar (fora do ar, ou a Photon recusando o Render), o Next chama a Photon direto em `src/server/external/photon.ts`, com a mesma caixa, as mesmas categorias e o mesmo formato de resposta.
- **Otimizar** — `POST /api/micro-trips/{id}/optimize` → `engine.optimizeRoute` → Java `POST /v1/route/optimize` → devolve a nova ordem (`[0, 2, 1, 3, 4]`) e o percurso nela. O Next confere que a ordem é uma **permutação** das paradas (nenhuma some, nenhuma repete) antes de gravar. Aqui o Java é indispensável: fora do ar → `502` e nada muda.

## 3. Distância e tempo: Haversine × 1,3

O Java **não usa mapa de ruas**. Ele estima a distância a partir das coordenadas, em duas etapas ([`Distances.java`](../../roteiros/src/main/java/app/triply/roteiros/service/Distances.java)):

**1. Haversine: a distância em linha reta sobre a Terra.** A Terra é (quase) uma esfera, então a menor distância entre dois pontos é um arco, não uma reta no plano. A fórmula de Haversine calcula esse arco a partir das latitudes (φ) e longitudes (λ) em radianos, com o raio médio da Terra R = 6371 km:

```text
a = sen²(Δφ / 2) + cos(φ1) · cos(φ2) · sen²(Δλ / 2)
d = 2 · R · arcsen(√a)
```

**2. Fator de desvio urbano: × 1,3.** Ninguém anda em linha reta numa cidade: as ruas fazem curvas e quarteirões obrigam a contornar. Multiplicar por 1,3 é uma aproximação comum para malhas urbanas (o caminho real costuma ser 20% a 40% maior que a reta).

**Exemplo:** MASP (−23,5614, −46,6559) → Parque Trianon (−23,5623, −46,6573). A reta dá ≈ 0,177 km; × 1,3 ≈ **0,23 km**.

**Tempo do trecho** ([`RouteCalculator.java`](../../roteiros/src/main/java/app/triply/roteiros/service/RouteCalculator.java) e [`TravelMode.java`](../../roteiros/src/main/java/app/triply/roteiros/model/TravelMode.java)):

```text
minutos = arredonda(km / velocidade × 60 + acréscimo do modo)
```

| Modo | Velocidade média | Acréscimo por trecho |
|---|---|---|
| A pé | 4,5 km/h | — |
| Bicicleta | 14 km/h | — |
| Transporte público | 18 km/h | +6 min (esperar o ônibus ou o metrô) |
| Carro | 22 km/h | +3 min (estacionar) |

MASP → Trianon a pé: 0,23 / 4,5 × 60 ≈ 3,07 → **3 min**. Um trecho com menos de 50 m conta como "o mesmo lugar" (0 min). No fim: `distanceKm` é a soma dos trechos, `travelMinutes` a soma dos tempos, `visitMinutes` a soma do tempo em cada parada e `totalMinutes` = deslocamento + visitas.

**É uma estimativa, e a tela deve tratá-la assim.** Com um serviço de rotas por ruas (OSRM, Google Directions) o número seria mais preciso, mas exigiria chave de API ou um servidor pesado. Para comparar ordens de visita e planejar um dia, a estimativa basta.

## 4. Otimizar o roteiro: vizinho mais próximo + 2-opt

**O problema.** Dadas as paradas, qual ordem de visita dá o menor percurso? É uma variante do **problema do caixeiro-viajante** (aqui, um caminho aberto: a primeira parada é fixa e não se volta ao início). Testar todas as ordens é inviável: com a primeira fixa, 5 paradas têm 4! = 24 ordens, mas 25 paradas têm 24! ≈ 6 × 10²³. Por isso usamos **heurísticas**: algoritmos rápidos que chegam a uma ordem muito boa, sem garantir a perfeita.

O otimizador ([`RouteOptimizer.java`](../../roteiros/src/main/java/app/triply/roteiros/service/RouteOptimizer.java)) faz três coisas:

1. **Vizinho mais próximo** (*nearest neighbor*): começa na primeira parada e vai sempre para a **mais perto ainda não visitada**. É rápido e intuitivo, mas "guloso": uma escolha boa agora pode forçar um salto longo depois.
2. **2-opt:** pega a ordem e testa **inverter um trecho dela**. Inverter o trecho entre as posições *i* e *k* troca duas ligações: (anterior → *i*) e (*k* → seguinte) viram (anterior → *k*) e (*i* → seguinte). Se a soma diminuir, mantém a inversão. Repete até nenhuma inversão ajudar. Num caminho aberto, se *k* é a última parada só existe a primeira ligação para trocar.
3. **Fica com o melhor dos dois pontos de partida:** roda o 2-opt sobre a ordem do vizinho mais próximo **e** sobre a ordem atual, e devolve a mais curta. Assim **o resultado nunca é pior** do que o roteiro que a pessoa já tinha. A primeira parada nunca sai do lugar.

### Exemplo real: "Um dia na Paulista" (do seed)

Distâncias estimadas (km, já com o fator 1,3) entre as 5 paradas:

| de \ para | MASP | Trianon | IMS | Japan House | Casa das Rosas |
|---|---|---|---|---|---|
| **MASP** | — | 0,23 | 1,17 | 1,93 | 2,05 |
| **Parque Trianon** | 0,23 | — | 1,15 | 1,98 | 2,11 |
| **Instituto Moreira Salles (IMS)** | 1,17 | 1,15 | — | 3,10 | 3,22 |
| **Japan House** | 1,93 | 1,98 | 3,10 | — | 0,13 |
| **Casa das Rosas** | 2,05 | 2,11 | 3,22 | 0,13 | — |

**Ordem do seed:** MASP → Trianon → IMS → Japan House → Casa das Rosas = 0,23 + 1,15 + **3,10** + 0,13 = **4,61 km**. O problema é o salto IMS → Japan House: o IMS fica numa ponta da Paulista e a Japan House na outra.

**Vizinho mais próximo, a partir do MASP:** o mais perto é o Trianon (0,23); do Trianon, o IMS (1,15); do IMS, a Japan House (3,10); e por fim a Casa das Rosas. **Dá exatamente a mesma ordem**, 4,61 km. O guloso caiu na armadilha: ir ao Trianon primeiro "porque é perto" obriga o salto longo depois.

**2-opt:** inverter o trecho [Trianon, IMS] troca as ligações MASP → Trianon (0,23) e IMS → Japan House (3,10), que somam 3,33 km, por MASP → IMS (1,17) e Trianon → Japan House (1,98), que somam 3,15 km. Ganha 0,18 km. Nenhuma outra inversão melhora, então o algoritmo para.

**Resultado:** MASP → **IMS → Trianon** → Japan House → Casa das Rosas = 1,17 + 1,15 + 1,98 + 0,13 = **4,43 km**; a pé, 59 min de deslocamento em vez de 61. A rota `POST /api/micro-trips/{id}/optimize` devolve exatamente isso (dá para testar em `/api-docs`; a tela não tem o botão).

**Custo:** a matriz de distâncias tem n² posições e cada rodada do 2-opt testa ≈ n²/2 inversões. Com no máximo 25 paradas, isso é instantâneo.

## 5. Por que o Java é stateless

*Stateless* quer dizer que o serviço **não guarda nada entre uma requisição e outra**: recebe coordenadas, calcula e responde. O plano original previa o CRUD das micro viagens no Java, com banco próprio; mudamos para esta divisão:

| | Next (Vercel) | Java (Render) |
|---|---|---|
| Sessão, login, dono de cada registro | sim | não |
| Banco (PostgreSQL) | sim (Drizzle, migrações) | não |
| Validação da entrada | sim (zod) | sim (Bean Validation, como defesa extra) |
| Cálculo de percurso e otimização | não | sim |
| Busca de lugares (Photon) | só como plano B | sim (caminho principal) |
| Segredos (`JWT_SECRET`, `DATABASE_URL`) | sim | **nenhum** |

Vantagens:

- **Nenhum segredo no Render.** O Java não acessa o banco nem conhece usuários, então não há senha de banco nem token para vazar ou configurar. A única variável dele é `PHOTON_URL`, que é pública.
- **Um só dono do banco.** Sem dois ORMs (Drizzle e JPA) migrando o mesmo PostgreSQL.
- **Dormir não perde nada.** Quando o Render desliga o serviço, não há estado para perder; ao acordar, ele responde igual.
- **Funciona sem o Java.** Como o Next guarda tudo, as micro viagens abrem, editam e salvam mesmo com o motor fora do ar — só ficam sem percurso.
- **Fácil de testar:** dada a mesma entrada, sai a mesma saída (testes JUnit em `roteiros/src/test`).

E a segurança? O Java aceita qualquer chamada, mas o que ele faz é inofensivo: calcular distâncias e repassar uma busca ao Photon. Quem decide *quem* pode ver e gravar o quê continua sendo o Next. E o Next **não confia cegamente** na resposta: valida o formato com zod e descarta uma ordem de otimização que não seja uma permutação das paradas enviadas.

## 6. O "sono" do Render e o `after()`

No **plano gratuito do Render**, um serviço sem requisições por ~15 minutos é desligado ("dorme"). A próxima requisição o acorda, mas leva **perto de 1 minuto** (subir o container e a JVM). Como o Triply lida com isso:

1. **Acordar antes de precisar.** As rotas `GET /api/micro-trips`, `POST /api/micro-trips` e `GET /api/micro-trips/{id}` chamam `after(wakeEngine)`. O [`after()`](https://nextjs.org/docs/app/api-reference/functions/after) do Next agenda uma função para rodar **depois que a resposta já foi enviada** — a pessoa não espera por ela. O `wakeEngine` faz um `GET /health` no Java (prazo de 60 s). Quem abre a lista ou o detalhe de uma micro viagem logo vai buscar lugares ou salvar paradas; enquanto isso, o Render acorda. Na Vercel, o `after()` usa o `waitUntil`, que mantém a função viva até a tarefa terminar (dentro do limite de duração da função).
2. **Prazos generosos no cliente:** 25 s para percurso e otimização, 20 s para a busca de lugares.
3. **Degradar em vez de quebrar:** salvar paradas com o motor dormindo grava as paradas com `route: null`. A busca de lugares tenta a Photon direto pelo Next; só se as duas falharem ela responde `502`. Otimizar responde `502` com a mensagem "O motor de roteiros não respondeu. Se ele estava parado, pode levar até 1 minuto para acordar: tente de novo em instantes."
4. **Na apresentação:** abra `/micro-viagens` uns minutos antes (ou o `/health` do serviço) para acordá-lo.

## 7. O código Java em 1 minuto

```text
roteiros/
├─ pom.xml                       # Spring Boot 3.5 (Web, Validation), Java 21
├─ Dockerfile                    # build com o Maven Wrapper; imagem final só com o JRE
└─ src/main/java/app/triply/roteiros/
   ├─ controller/  # recebe as requisições: RouteController (/v1/route/*), PlacesController (/v1/places), HealthController
   ├─ dto/         # formato do JSON que entra e sai: RouteRequest, StopRequest, OptimizeResponse, PlacesResponse
   ├─ model/       # dados do domínio: Stop, Leg, RouteSummary, TravelMode (velocidades), Place
   ├─ service/     # regras: Distances (Haversine × 1,3), RouteCalculator, RouteOptimizer, PlaceSearchService, PlacesCache (10 min)
   ├─ client/      # API externa: PhotonClient, PhotonParser (GeoJSON → lugar), PlaceCategories (pt-BR)
   ├─ config/      # RestClient do Photon: URL, User-Agent, timeout de 15 s
   └─ exceptions/  # erros no mesmo formato ApiError do Next, em pt-BR
```

Para rodar e testar localmente (precisa do JDK 21; o Maven vem no *wrapper*):

```bash
cd roteiros && JAVA_HOME=/opt/homebrew/opt/openjdk@21 ./mvnw spring-boot:run   # http://localhost:8080
cd roteiros && JAVA_HOME=/opt/homebrew/opt/openjdk@21 ./mvnw test              # JUnit + MockMvc
curl -s -X POST http://localhost:8080/v1/route/summary -H 'Content-Type: application/json' \
  -d '{"mode":"a_pe","stops":[{"latitude":-23.5614,"longitude":-46.6559,"durationMinutes":120},{"latitude":-23.5623,"longitude":-46.6573,"durationMinutes":30}]}'
```

O contrato completo dos endpoints `/v1/*` está em [`docs/API.md`](../API.md#serviço-java-triply-roteiros).

## Perguntas prováveis do professor

**Por que Java, se o resto é TypeScript?**
É requisito da parte 2. Para não ser uma peça decorativa, demos ao Java uma função real e bem delimitada: o cálculo dos roteiros. Ele vive num serviço separado, com contrato HTTP/JSON.

**Por que o front não chama o Java direto?**
Pelo mesmo motivo das APIs externas: um único ponto de entrada (`/api/*`) que confere a sessão, valida a entrada e padroniza os erros. O front não precisa saber que o Java existe, nem lidar com CORS ou com o serviço dormindo.

**Por que o Java não tem banco?**
Para ter um só dono dos dados (o Next), nenhum segredo no Render e para que o app funcione mesmo com o Java fora do ar. O plano inicial previa banco no Java; mudamos ao ver esses custos.

**Por que o Java não está na Vercel?**
A Vercel executa Node.js (e algumas outras linguagens), mas não Java. O Render roda qualquer container Docker e tem plano gratuito.

**A distância é real?**
É uma estimativa: linha reta sobre a esfera (Haversine) × 1,3 de desvio urbano. Serve para comparar ordens e planejar o dia. Roteamento por ruas exigiria um serviço pago ou um servidor de rotas pesado.

**Por que 1,3?**
É uma aproximação usual para cidades: o caminho pelas ruas costuma ser 20% a 40% maior que a reta. Está numa constante (`URBAN_DETOUR_FACTOR`), fácil de ajustar.

**A otimização acha a melhor ordem possível?**
Não garante, porque o problema é o do caixeiro-viajante, sem algoritmo rápido e exato conhecido. Vizinho mais próximo + 2-opt chega a uma ordem muito boa em milissegundos e, como também partimos da ordem atual, **nunca piora** o roteiro.

**Por que a primeira parada fica fixa?**
Ela é o ponto de partida (onde a pessoa começa o dia, como o hotel). Mudar a partida mudaria o passeio, não só a ordem.

**O que acontece se o Java cair no meio da apresentação?**
A micro viagem abre e salva normalmente, só sem distância e tempo. A busca de lugares cai no plano B (o Next consulta a Photon direto). Para o percurso, acordamos o serviço antes.

**Como o Next sabe que a resposta do Java está certa?**
Valida o formato com zod e confere que a ordem otimizada é uma permutação das paradas enviadas. Qualquer coisa fora disso é tratada como "motor indisponível".

**Onde estão os testes do Java?**
Em `roteiros/src/test`: distâncias (Haversine), cálculo de tempos, otimizador (casos pequenos com resposta conhecida), cache, cliente do Photon (com um servidor falso) e os endpoints (MockMvc).

**De onde vêm os lugares? Precisa de chave?**
Do Photon, da komoot, que busca nos dados do OpenStreetMap. É gratuito e sem chave; pedimos com um `User-Agent` identificado, guardamos em cache por 10 minutos e o front só busca depois de 300 ms sem digitar. Os dados são © colaboradores do OpenStreetMap (ODbL), e o mapa mostra a atribuição.

## Para a apresentação

- **Frase-chave:** "o Next guarda e protege, o Java calcula". Mostre o diagrama da seção 2.
- **Ao vivo:** entre como Enzo, abra `/micro-viagens` → "Um dia na Paulista" e mostre o mapa e o resumo (4,61 km). Para mostrar a otimização, use o "Try it" de `POST /api/micro-trips/{id}/optimize` em `/api-docs` e explique com a tabela da seção 4.
- **Troque o modo** para bicicleta: a distância fica igual e os tempos caem — é o mesmo cálculo com outra velocidade.
- **Busque "Ibirapuera"** e adicione como parada: é o caminho front → Next → Java → Photon.
- **Mostre o Java rodando:** o `/health` do serviço no Render (`https://triply-roteiros.onrender.com/health`) e o código de `RouteOptimizer.java`.
- **Antes de começar:** abra `/micro-viagens` uns minutos antes para o Render acordar.
