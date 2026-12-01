# Guia do Triply

Material de estudo e de apresentação do projeto: como o app funciona, quais APIs usa, como o front conversa com o back, onde os dados ficam salvos e como funcionam as micro viagens e o módulo em Java (parte 2).

## Resumo em 30 segundos

- **O que é:** um web app para **planejar viagens** e depois **registrar como foram**. Ele foi feito a partir de um protótipo mobile do Figma e adaptado para web. Na parte 2 ganhou as **micro viagens**: roteiros de um dia dentro de uma cidade, com mapa e otimização da ordem das paradas.
- **APIs próprias:** o back-end expõe uma **API REST** em `/api/*` (23 operações). O front só conversa com ela.
- **APIs externas:** Open-Meteo (destinos e clima), AwesomeAPI → ExchangeRate-API → Frankfurter (cotação), Wikipedia/Wikimedia Commons (fotos), flagcdn (bandeiras) e Photon (lugares do OpenStreetMap). Todas são consumidas **pelos servidores**; o navegador só baixa imagens (fotos, bandeiras e os tiles do mapa).
- **Dados:** em produção, no **PostgreSQL** (Neon). Para rodar localmente sem instalar nada, o padrão continua sendo um **banco em memória**; a troca é uma variável de ambiente.
- **Java:** o **motor de roteiros** `triply-roteiros` (Spring Boot, no Render) calcula distâncias e tempos, otimiza a ordem das paradas e busca lugares. Só o back do Next o chama.
- **No ar:** https://triply-kappa-sepia.vercel.app (Vercel), com documentação interativa em [`/api-docs`](https://triply-kappa-sepia.vercel.app/api-docs).

## O Triply em uma imagem

```mermaid
flowchart LR
  subgraph Navegador
    UI["Telas React<br/>(src/app, src/components)"]
    AC["api-client + hooks<br/>(src/lib, src/hooks)"]
  end

  subgraph Servidor["Servidor Next.js (Vercel)"]
    PX["proxy.ts<br/>protege as páginas"]
    API["API REST /api/*<br/>(Route Handlers)"]
    SV["Serviços<br/>(src/server)"]
    RP["Repositórios<br/>(src/db)"]
  end

  PG[("PostgreSQL — Neon<br/>produção")]
  MEM[("Banco em memória<br/>padrão local")]

  subgraph Render["Render"]
    JV["Motor de roteiros<br/>Java + Spring Boot"]
  end

  subgraph Externas["APIs externas"]
    OM["Open-Meteo<br/>geocoding + clima"]
    FX["AwesomeAPI → ExchangeRate-API<br/>→ Frankfurter (cotação)"]
    WK["Wikipedia + Commons<br/>(fotos)"]
    PH["Photon<br/>(lugares, OpenStreetMap)"]
  end

  UI --> AC
  AC -->|fetch JSON + cookie de sessão| API
  UI -.->|navegação| PX
  API --> SV
  SV --> RP
  RP -->|DB_DRIVER=postgres| PG
  RP -.->|DB_DRIVER=memory| MEM
  SV --> OM
  SV --> FX
  SV --> WK
  SV -->|ROTEIROS_URL| JV
  JV --> PH
  UI -.->|img src| IMG["Wikimedia / flagcdn / tiles do OSM<br/>(arquivos de imagem)"]
```

Como ler o diagrama:
1. As **telas** nunca falam com o banco, com o Java nem com as APIs externas. Elas chamam a **API própria** (`/api/...`) por meio de um cliente HTTP único.
2. Cada rota da API valida a entrada, confere quem está logado e chama um **serviço** com a regra de negócio.
3. Os serviços leem e gravam por meio de **repositórios**. Em produção a implementação é o PostgreSQL; localmente, por padrão, é em memória. Trocar uma pela outra não mexe nas rotas nem no front.
4. Quando é preciso enriquecer um destino (bandeira, moeda, clima, foto), os serviços consultam as **APIs externas**. As respostas ficam em cache e, se uma API falhar, só aquele pedaço fica vazio.
5. Para as **micro viagens**, os serviços pedem ao **motor de roteiros em Java** as distâncias, os tempos, a melhor ordem das paradas e a busca de lugares (que ele faz no Photon). O Java só calcula: quem grava é o Next.
6. O navegador baixa direto apenas os **arquivos de imagem** (fotos da Wikimedia, bandeiras da flagcdn e os tiles do mapa do OpenStreetMap).

## Os documentos

| # | Documento | Pergunta que responde |
|---|---|---|
| 1 | [Visão geral — como o Triply funciona](01-visao-geral.md) | O que o app faz, quais são as telas, com que tecnologias foi feito e como rodar? |
| 2 | [APIs — próprias e externas](02-apis.md) | Quais APIs criamos, quais consumimos e como lidamos com falhas e cache? |
| 3 | [Conexão front ↔ back](03-conexao-front-back.md) | Como uma tela pede dados ao servidor, como funciona o login e como os erros voltam? |
| 4 | [Armazenamento de dados](04-armazenamento-de-dados.md) | Onde cada informação fica salva, como o PostgreSQL entrou em produção e o que o modo memória ainda faz? |
| 5 | [Micro viagens e o módulo Java](05-micro-viagens-e-java.md) | O que é uma micro viagem, como o Next conversa com o Java, como se calcula a distância e como funciona a otimização? |

Referências mais detalhadas, para quando precisar do detalhe fino:
- [`docs/API.md`](../API.md): referência completa dos endpoints, com exemplos de requisição e resposta.
- [`docs/SPEC.md`](../SPEC.md): especificação do produto (telas, design system, modelo de dados, decisões).
- [`docs/plano-parte-2.md`](../plano-parte-2.md): plano e registro da parte 2 (o que mudou em relação ao plano e o que falta no deploy).
- [`docs/qa/relatorio-qa.md`](../qa/relatorio-qa.md): relatório de testes (funcionais, de segurança e de regressão).
- Página [`/sobre`](https://triply-kappa-sepia.vercel.app/sobre) do app: a arquitetura explicada dentro do próprio produto.

## Requisitos da disciplina → onde estão atendidos

| Requisito (DSW3) | Como o Triply atende | Onde ver |
|---|---|---|
| APIs próprias para o front se comunicar com o back | API REST em `/api/*`: autenticação, perfil, viagens, micro viagens, destinos, lugares e documentação | [02-apis.md](02-apis.md) · [`/api-docs`](https://triply-kappa-sepia.vercel.app/api-docs) |
| Consumo de API externa | Open-Meteo, cotação de moedas (3 provedores com fallback), Wikipedia/Commons, flagcdn e Photon (via o Java) | [02-apis.md](02-apis.md) · painel de insights em "Novo plano" |
| Telas a partir do protótipo | As telas do Figma mobile, adaptadas para web responsivo | [01-visao-geral.md](01-visao-geral.md) |
| Hospedagem para apresentar | Next.js na Vercel; serviço Java no Render | https://triply-kappa-sepia.vercel.app |
| **Parte 2:** banco de dados | PostgreSQL (Neon) com Drizzle ORM e migrações; o banco em memória ficou só para rodar localmente | [04-armazenamento-de-dados.md](04-armazenamento-de-dados.md) |
| **Parte 2:** micro viagens | Roteiros de um dia numa cidade: paradas, mapa, busca de lugares, otimização e resumo do percurso | [05-micro-viagens-e-java.md](05-micro-viagens-e-java.md) · `/micro-viagens` |
| **Parte 2:** módulo em Java | Motor de roteiros `triply-roteiros` (Java 21 + Spring Boot), stateless, chamado só pelo back | [05-micro-viagens-e-java.md](05-micro-viagens-e-java.md) · pasta `roteiros/` |

## Contas de demonstração

Todas usam a senha **`triply123`**. Cada conta tem a **sua própria cópia** das 7 viagens de demonstração (2 realizadas e 5 planejadas) e das 2 micro viagens em São Paulo ("Um dia na Paulista" e "Centro histórico de São Paulo"), então o que uma pessoa edita não aparece para as outras.

| Nome | E-mail |
|---|---|
| Enzo Rodrigues | `enzo@triply.app` |
| Tabata | `tabata@triply.app` |
| Pietra | `pietra@triply.app` |
| Vitor | `vitor@triply.app` |
| Wesley | `wesley@triply.app` |
| Adilson | `adilson@triply.app` |

> Contas criadas pelo cadastro funcionam normalmente e, com o PostgreSQL de produção, ficam salvas. Só quem roda no modo memória (o padrão local) as perde quando o servidor reinicia. As contas acima fazem parte dos dados iniciais (seed) e voltam sempre iguais.

## Glossário rápido

| Termo | Em uma frase |
|---|---|
| **API REST** | Um conjunto de URLs (`/api/trips`, `/api/profile`...) que recebem e devolvem JSON, usando os métodos HTTP (GET lê, POST cria, PATCH altera, DELETE apaga). |
| **JSON** | Formato de texto para trocar dados entre front e back (`{"destination": "Paris"}`). |
| **Route Handler** | Arquivo `route.ts` do Next.js que responde a uma URL da API, no servidor. |
| **JWT** | Um "crachá" digital assinado pelo servidor que diz quem é o usuário. Fica num cookie. |
| **Cookie httpOnly** | Cookie que o navegador envia sozinho em cada requisição e que o JavaScript da página não consegue ler, o que protege a sessão. |
| **Cache** | Guardar por um tempo a resposta de uma API externa para não perguntar de novo a cada acesso. |
| **Repositório** | Camada que esconde *onde* os dados ficam. Os serviços pedem "salve esta viagem" sem saber se é memória ou PostgreSQL. |
| **ORM (Drizzle)** | Biblioteca que transforma código TypeScript em comandos SQL (usada na parte 2). |
| **Serverless / cold start** | Na Vercel, o servidor liga sob demanda. Quando ele "acorda" do zero (cold start), a memória começa vazia; por isso o banco de produção é o PostgreSQL, que fica fora da função. |
| **Stateless** | Serviço que não guarda nada entre uma requisição e outra. É o caso do motor de roteiros em Java: recebe coordenadas e devolve cálculos. |
| **Haversine** | Fórmula que calcula a distância entre dois pontos da Terra a partir das latitudes e longitudes. |
| **2-opt** | Técnica que melhora um roteiro invertendo trechos dele enquanto isso encurtar o percurso. |
| **OpenAPI** | Padrão para descrever uma API. Gera a documentação interativa de `/api-docs`. |

## Para a apresentação

- **Abra com o diagrama acima:** front → API própria → serviços → repositórios e APIs externas. Ele resume o trabalho inteiro.
- **Siga a ordem dos documentos** como roteiro: o que o app faz (1), quais APIs (2), como o front fala com o back (3), onde ficam os dados (4) e a parte 2, com micro viagens e Java (5).
- **Demonstração ao vivo sugerida:**
  1. Entrar com uma conta de demonstração.
  2. Criar um plano: buscar um destino e mostrar o painel com bandeira, cotação, clima e foto vindos das APIs externas.
  3. Registrar uma viagem como realizada e ver o perfil atualizar.
  4. Abrir "Um dia na Paulista" em `/micro-viagens`, mostrar o mapa e clicar em "Otimizar roteiro" (4,61 km → 4,43 km).
  5. Abrir o `/api-docs` e executar uma rota com "Try it".
- **Uns minutos antes de apresentar,** abra o app uma vez com cada destino da demonstração e abra `/micro-viagens`. Isso "acorda" o servidor e o motor de roteiros no Render (que dorme depois de ~15 min sem uso) e deixa as respostas das APIs externas em cache.
