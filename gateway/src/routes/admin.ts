import { Router, type Response } from "express";
import { analyticsAdminPool } from "../lib/analyticsAdminDb";
import { prisma } from "../lib/prisma";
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
