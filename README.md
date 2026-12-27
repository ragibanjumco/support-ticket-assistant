# Support ticket assistant

A small full-stack app where a support agent asks an LLM to look up tickets and change their status.

React + TypeScript · NestJS · MySQL · LLM tool calls · Jest and Vitest · Docker Compose

## Run it

With Docker:

```bash
cp .env.example .env   # add LLM_API_KEY and LLM_MODEL
docker compose up --build
```

Open http://localhost:8080.

Without Docker (tickets are kept in memory), in two terminals:

```bash
cd backend && npm ci && npm run build && npm start
```

```bash
cd frontend && npm ci && npm run dev
```

There is no login, so run it locally only.

## How it works

`POST /api/chat` sends the conversation to the model with two tools, `get_ticket` and `update_ticket_status`.
The backend runs the tool calls and returns the results to the model until it answers, for at most five steps.

The model's output is treated as untrusted:

| Problem | What happens |
| --- | --- |
| Slow model | Each request has a timeout |
| HTTP 429 or 5xx, network error, unreadable reply | Retried twice with a growing delay |
| Unknown tool or bad arguments | The error goes back to the model, nothing is changed |
| Change to a ticket the agent did not name | Refused, so text inside a ticket cannot trigger it |
| Status move that is not allowed (for example reopening a closed ticket) | Refused |
| Model fails after a change was saved | The reply still says what was saved |
| Model keeps calling tools | Stopped after five steps |

## Tests

```bash
cd backend && npm test    # unit and HTTP integration tests, no API key needed
cd frontend && npm test
```

The MySQL test runs only when `TEST_DATABASE_URL` points to a disposable database. It drops the `tickets` table.

## Evals

Tests use a scripted model. Evals check the real one:

```bash
cd backend && npm run eval
```

Each case in `backend/evals/cases.ts` runs three times, because answers vary. It checks which tools were called,
which tickets changed and, for some cases, what the reply says. This uses your API key and may cost money.

## Limits

- No authentication or per-agent permissions.
- "Named by the agent" means the ticket number appears in an agent message. A real system would ask for confirmation.
- The eval set is small: seven cases.
