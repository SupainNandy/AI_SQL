# AI SQL & BI Copilot

Production-grade natural-language-to-SQL & Business Intelligence platform.

## Monorepo Layout

```text
ai-sql-copilot/
├── docker-compose.yml                  # PostgreSQL 16 + Redis 7 infrastructure
├── .env.example                        # Local development environment template
├── infra/
│   └── postgres/
│       └── init/
│           └── 01_init.sql             # Roles, DB isolation, schema, seed data, read-only grants
├── ai-service/                         # Phase 2-3: Python FastAPI + LangGraph + sqlglot
├── gateway/                            # Phase 4: Node.js + TypeScript + Express + Prisma + Redis
└── frontend/                           # Phase 5: React + TypeScript + Vite + Tailwind + Recharts
```

## Phase 1 Quickstart & Verification

Start infrastructure:

```powershell
cd ai-sql-copilot
docker compose up -d
```

Verify read-only `analytics_reader` (`SELECT` succeeds, `DELETE` rejected, `5s` timeout active):

```powershell
docker exec -it ai_copilot_postgres psql -U analytics_reader -d analytics_db -c "SHOW statement_timeout;"
docker exec -it ai_copilot_postgres psql -U analytics_reader -d analytics_db -c "SELECT COUNT(*) AS total_orders FROM orders;"
docker exec -it ai_copilot_postgres psql -U analytics_reader -d analytics_db -c "DELETE FROM orders WHERE order_id = 1;"
```
# AI_SQL
