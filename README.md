# SearchMind AI

SearchMind helps readers move from a question to a short answer, inspect the supporting pages and ask a follow-up without repeating context. Ordinary result lists leave the synthesis to the reader. Language models alone can miss recent information. This project lets the reader choose a direct Gemini answer or a Tavily-assisted answer with traceable references.

## What you can do

- Stream answers, copy Markdown, regenerate the latest turn and explore suggested questions.
- Inspect numbered citations and source cards. Explicitly switch to direct AI when retrieval fails.
- Search as a temporary guest or register for persistent history, bookmarks and deletion.
- Use a responsive sidebar and light or dark theme. There is no application paywall.

## Architecture and request flow

```mermaid
flowchart LR
  A[React browser] -->|same origin /api| B[Vite or Vercel proxy]
  B --> C[Express on Node]
  C --> D[JWT and usage checks]
  D --> E[Search controller]
  E -->|Web only| F[Tavily]
  F -->|normalized evidence| E
  E --> G[Gemini]
  G -->|stream| E
  E --> H[Validate citation IDs]
  H --> I[(Atlas or guest memory)]
  I -->|final conversation| A
```

React validates a question, sends a POST and reads newline-delimited JSON. Express filters origins, limits requests, verifies the session and looks up an owned conversation. A web follow-up first asks Gemini for a standalone query. Tavily contributes up to five excerpts. Direct AI skips retrieval. The server constructs a bounded prompt and forwards provisional text. It checks references, saves the completed turn and sends the final conversation. React renders Markdown and refreshes history. Failed retrieval offers retry or explicit fallback.

## Repository map

```text
client/  React, Vite, Tailwind, React Router, Axios, Lucide, React Markdown
  src/   components, pages, layouts, context, hooks, services, utils
  tests/ Playwright browser checks
  vercel.json
server/  Node 24, Express, Google GenAI, fetch, Mongoose, JWT, bcrypt
  src/   config, routes, middleware, controllers, services, models, utils
  tests/ Node test runner and Supertest
docs/    design, logic, API, setup, database, interviews, deployment, testing
render.yaml
```

## Start locally

Use Node 24 and npm. From the project root, install the two independent packages. The copy commands preserve existing local settings.

```sh
(cd server && npm ci)
(cd client && npm ci)
cp -n server/.env.example server/.env
cp -n client/.env.example client/.env
```

Follow [provider setup](docs/API_SETUP_GUIDE.md) and [Atlas setup](docs/DATABASE_GUIDE.md). Set PORT to 5050 if macOS AirPlay uses 5000. Vite reads this port on startup. Leave VITE_API_BASE_URL at /api. Start each command from the project root in its own terminal.

```sh
npm --prefix server run dev
npm --prefix client run dev
```

Open http://localhost:5173. Use localhost consistently for the origin check. Without keys you can inspect the interface and error handling. A Gemini key enables direct guest answers. Web Search also needs Tavily. Accounts require Atlas. Use a persistent JWT secret to keep sessions across restarts.

## Check and deploy

Run `npm --prefix server test`, lint each package with `npm --prefix client run lint` and `npm --prefix server run lint`, then `npm --prefix client run build`. For browser tests run `npm --prefix client test` with Chrome and both servers running. See [testing](docs/TESTING.md).

Initialize an empty GitHub remote, push reviewed files, deploy server on Render and set the real proxy host before deploying client on Vercel. Follow [deployment](docs/DEPLOYMENT.md). The checked-in proxy deliberately uses an invalid hostname until configured.

## Read further

[Architecture](docs/ARCHITECTURE.md) · [Hinglish walkthrough](docs/PROJECT_LOGIC.md) · [API contracts](docs/API_DOCUMENTATION.md) · [Interview practice](docs/INTERVIEW_GUIDE.md)

## Limits and next steps

This app uses hosted models. It performs no training. Providers receive questions and selected context. Avoid private queries. A valid reference ID only identifies a retrieved page. Check its claims yourself. Provider plans, regional access, free quotas and cold starts vary. Guest data and burst limits are process-local. Clearing cookies starts a new guest identity. Quotas count attempts, including failures after admission. Bookmarks share the life of their conversation. Logout clears the browser cookie and a copied token can remain valid until expiration.

Before a large public rollout, add shared rate limits, session revocation, abuse monitoring, pagination, email verification, backup/restore drills and evaluated citation quality. Review provider privacy terms and configure budget alerts.
