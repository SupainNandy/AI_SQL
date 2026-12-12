# AI SQL & BI Copilot — Project Roadmap (M0 → M6)

Yeh file poore project ka step-by-step milestone plan hai. Har milestone me **Goal**, **Key Files**, **Interview Concepts**, aur **Hand-Code Practice** clearly likha hai.

---

## M0 — Monorepo & Infrastructure Setup (Completed)
**Goal:** Local development environment, databases, caching, aur GUI tools ready karna.

- **Key Files:**
  - `docker-compose.yml` — PostgreSQL 16, Redis 7, pgAdmin 4 (`:5050`), RedisInsight (`:5540`)
  - `.env.example` & `.gitignore`
  - `ai-service/`, `gateway/`, `frontend/` placeholders
- **Interview Concepts:**
  - Container networking (`copilot_net`), healthchecks (`pg_isready -h 127.0.0.1`), Redis `volatile-lru` eviction policy.

---

## M1 — Database Design, Seed Data & Zero-Trust SQL Security (Completed — Pending Live Docker Verify)
**Goal:** `app_db` aur `analytics_db` ko isolate karna, realistic e-commerce data seed karna (1,000+ orders), aur `analytics_reader` ko strict read-only banana.

- **Key Files:**
  - `infra/postgres/init/01_init.sql`
- **Database Schema (`analytics_db`):**
  - `customers` (350 rows) ──< `orders` (1,200 rows) ──< `order_items` (~3,000 rows) >── `products` (45 rows)
- **Interview Concepts:**
  - Defense-in-depth: `default_transaction_read_only = on` + table-level `GRANT SELECT` + `statement_timeout = '5s'` + cross-DB `REVOKE ALL FROM PUBLIC`.
- **Verification:**
  - `SELECT` succeeds, `DELETE` fails, `pg_sleep(7)` times out at `5s`, `analytics_reader` cannot connect to `app_db`.

---

## M2 — Python AI Service: FastAPI + LangGraph + `sqlglot` (Phase 2)
**Goal:** Natural-language question ko safe SQL me convert karke `analytics_db` par execute karna with self-correcting retry loop.

- **Key Files (`ai-service/`):**
  - `app/main.py` — FastAPI `/query` & `/health` endpoints
  - `app/security/sql_validator.py` — `sqlglot` AST parser (reject non-`SELECT`, multi-statement, enforce `LIMIT 500`)
  - `app/graph/workflow.py` — LangGraph `StateGraph`:
    `generate_sql` → `validate_sql` → `execute_sql` → (error? → `correct_sql`, max 3 retries) → `format_response`
  - `app/db/postgres.py` — Read-only connection + `Decimal`/`date` JSON serialization
- **Hand-Code Practice:**
  - `sqlglot` AST check likhna aur LangGraph conditional retry edge implement karna.

---

## M3 — Structured BI Output & Chart Config (Phase 3)
**Goal:** Raw SQL rows ko frontend-ready structured JSON contract me convert karna.

- **Response Contract:**
  - `sql`: final executed query
  - `rows`: JSON-serializable array of objects
  - `summary`: 2-sentence plain-English business insight
  - `chart`: `{ type: "bar" | "line" | "pie" | "table", x_key: string, y_key: string }`
- **Interview Concepts:**
  - Pydantic v2 strict validation, deterministic LLM structured outputs.

---

## M4 — Node.js BFF Gateway: Auth, History & Rate Limiting (Phase 4)
**Goal:** Production API gateway jo users ko authenticate kare, Redis rate-limit lagaye, aur `ai-service` ko proxy kare.

- **Key Files (`gateway/`):**
  - `prisma/schema.prisma` — `User`, `QueryHistory`, `SavedDashboard` tables in `app_db`
  - `src/middleware/auth.ts` — JWT verification
  - `src/middleware/rateLimit.ts` — Redis rate limiter (20 AI queries/hour per user)
  - `src/routes/query.ts` — Forward to `http://ai-service:8000/query` + save history
- **Hand-Code Practice:**
  - Prisma schema design + Redis rate limiter middleware.

---

## M5 — React Analytics Workspace (Phase 5)
**Goal:** Non-technical users ke liye interactive BI dashboard.

- **Key Files (`frontend/`):**
  - Natural-language query bar + sample business prompts
  - Live agent status indicator
  - Dynamic Recharts renderer (`bar`, `line`, `pie`, `table`)
  - Toggleable **"View SQL & Raw Data"** drawer
- **Hand-Code Practice:**
  - Dynamic chart switcher component in TypeScript + Recharts.

---

## M6 — Production Scale: Schema Pruning, Observability & Eval (Phase 6)
**Goal:** Large schemas par accuracy aur latency improve karna aur system ko benchmark karna.

- **Features:**
  - **Schema Pruning:** `pgvector` / Qdrant se sirf relevant tables/columns prompt me bhejna
  - **Observability:** Langfuse tracing (token cost, latency, retry rate)
  - **Evaluation:** 20-question automated accuracy & safety benchmark script
