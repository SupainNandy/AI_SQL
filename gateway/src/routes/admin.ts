import { Router, type Response } from "express";
import { config } from "../config";
import { analyticsAdminPool } from "../lib/analyticsAdminDb";
import { prisma } from "../lib/prisma";
import { redis } from "../lib/redis";
import {
  requireAdmin,
  requireAuth,
  type AuthenticatedRequest,
} from "../middleware/auth";

export const adminRouter = Router();

adminRouter.use(requireAuth, requireAdmin);

adminRouter.get("/tables", async (_req: AuthenticatedRequest, res: Response) => {
  try {
    const result = await analyticsAdminPool.query(
      `SELECT tablename AS table_name
       FROM pg_tables
       WHERE schemaname = 'public'
       ORDER BY tablename;`
    );
    res.json({ tables: result.rows });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : "Failed to list tables",
    });
  }
});

adminRouter.get("/schema", async (_req: AuthenticatedRequest, res: Response) => {
  try {
    const dbRes = await analyticsAdminPool.query<{ db: string }>(
      `SELECT current_database() AS db;`
    );
    const database = dbRes.rows[0]?.db ?? "analytics_db";

    const colsRes = await analyticsAdminPool.query<{
      table_name: string;
      column_name: string;
      data_type: string;
      is_nullable: string;
    }>(
      `SELECT c.table_name, c.column_name, c.data_type, c.is_nullable
       FROM information_schema.columns c
       JOIN information_schema.tables t
         ON c.table_schema = t.table_schema AND c.table_name = t.table_name
       WHERE c.table_schema = 'public' AND t.table_type = 'BASE TABLE'
       ORDER BY c.table_name, c.ordinal_position;`
    );

    const constraintsRes = await analyticsAdminPool.query<{
      table_name: string;
      column_name: string;
      constraint_type: string;
      foreign_table_name: string | null;
      foreign_column_name: string | null;
    }>(
      `SELECT
         tc.table_name,
         kcu.column_name,
         tc.constraint_type,
         ccu.table_name AS foreign_table_name,
         ccu.column_name AS foreign_column_name
       FROM information_schema.table_constraints tc
       JOIN information_schema.key_column_usage kcu
         ON tc.constraint_name = kcu.constraint_name
         AND tc.table_schema = kcu.table_schema
       LEFT JOIN information_schema.constraint_column_usage ccu
         ON tc.constraint_name = ccu.constraint_name
         AND tc.table_schema = ccu.table_schema
         AND tc.constraint_type = 'FOREIGN KEY'
       WHERE tc.table_schema = 'public'
         AND tc.constraint_type IN ('PRIMARY KEY', 'FOREIGN KEY', 'UNIQUE');`
    );

    const constraintMap = new Map<
      string,
      { pk: boolean; uk: boolean; fk?: { table: string; column: string } }
    >();

    for (const row of constraintsRes.rows) {
      const key = `${row.table_name}.${row.column_name}`;
      const existing = constraintMap.get(key) ?? { pk: false, uk: false };
      if (row.constraint_type === "PRIMARY KEY") existing.pk = true;
      if (row.constraint_type === "UNIQUE") existing.uk = true;
      if (
        row.constraint_type === "FOREIGN KEY" &&
        row.foreign_table_name &&
        row.foreign_column_name
      ) {
        existing.fk = {
          table: row.foreign_table_name,
          column: row.foreign_column_name,
        };
      }
      constraintMap.set(key, existing);
    }

    const tableMap = new Map<
      string,
      {
        table_name: string;
        columns: {
          column_name: string;
          data_type: string;
          is_nullable: boolean;
          is_primary_key: boolean;
          is_unique: boolean;
          foreign_key?: { table: string; column: string };
        }[];
      }
    >();

    for (const col of colsRes.rows) {
      if (!tableMap.has(col.table_name)) {
        tableMap.set(col.table_name, { table_name: col.table_name, columns: [] });
      }
      const cInfo = constraintMap.get(`${col.table_name}.${col.column_name}`);
      tableMap.get(col.table_name)!.columns.push({
        column_name: col.column_name,
        data_type: col.data_type,
        is_nullable: col.is_nullable === "YES",
        is_primary_key: cInfo?.pk ?? false,
        is_unique: cInfo?.uk ?? false,
        ...(cInfo?.fk ? { foreign_key: cInfo.fk } : {}),
      });
    }

    res.json({ database, tables: Array.from(tableMap.values()) });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : "Failed to load schema",
    });
  }
});

adminRouter.post("/sql", async (req: AuthenticatedRequest, res: Response) => {
  const { sql } = req.body as { sql?: string };
  if (!sql || !sql.trim()) {
    res.status(400).json({ error: "sql is required" });
    return;
  }

  try {
    const result = await analyticsAdminPool.query(sql);
    res.json({
      command: result.command,
      rowCount: result.rowCount,
      rows: result.rows ?? [],
    });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : "SQL execution failed",
    });
  }
});

adminRouter.delete(
  "/tables/:tableName",
  async (req: AuthenticatedRequest, res: Response) => {
    const tableName = String(req.params.tableName);
    if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(tableName)) {
      res.status(400).json({ error: "Invalid table name" });
      return;
    }

    try {
      await analyticsAdminPool.query(`DROP TABLE IF EXISTS "${tableName}" CASCADE;`);
      res.json({ dropped: tableName });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : "Failed to drop table",
      });
    }
  }
);

adminRouter.post(
  "/users/:id/promote",
  async (req: AuthenticatedRequest, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: "Invalid user id" });
      return;
    }

    const user = await prisma.user.update({
      where: { id },
      data: { role: "admin" },
      select: { id: true, email: true, name: true, role: true },
    });
    res.json({ user });
  }
);

adminRouter.get(
  "/rate-limits",
  async (_req: AuthenticatedRequest, res: Response) => {
    try {
      const users = await prisma.user.findMany({
        select: { id: true, email: true, name: true, role: true },
        orderBy: { id: "asc" },
      });

      const items = await Promise.all(
        users.map(async (u) => {
          const key = `ratelimit:query:user:${u.id}`;
          const [rawCount, ttl] = await Promise.all([
            redis.get(key),
            redis.ttl(key),
          ]);
          const used = rawCount ? Number(rawCount) : 0;
          return {
            userId: u.id,
            email: u.email,
            name: u.name,
            role: u.role,
            used,
            limit: config.rateLimitMaxPerHour,
            remaining: Math.max(0, config.rateLimitMaxPerHour - used),
            resetInSeconds: ttl > 0 ? ttl : 0,
          };
        })
      );

      res.json({ users: items });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : "Failed to load rate limits",
      });
    }
  }
);
