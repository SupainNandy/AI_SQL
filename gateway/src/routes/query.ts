import { Router, type Response } from "express";
import { config } from "../config";
import { prisma } from "../lib/prisma";
import { requireAuth, type AuthenticatedRequest } from "../middleware/auth";
import { rateLimitQueries } from "../middleware/rateLimit";

export const queryRouter = Router();

interface AiQueryResponse {
  sql: string;
  rows: Record<string, unknown>[];
  summary: string;
  chart: { type: "bar" | "line" | "pie" | "table"; x_key: string; y_key: string };
  retries_used: number;
}

queryRouter.post(
  "/query",
  requireAuth,
  rateLimitQueries,
  async (req: AuthenticatedRequest, res: Response) => {
    const { question } = req.body as { question?: string };
    if (!question || question.trim().length < 3) {
      res.status(400).json({ error: "question must be at least 3 characters" });
      return;
    }

    try {
      const aiResponse = await fetch(`${config.aiServiceUrl}/query`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: question.trim() }),
      });

      const payload = (await aiResponse.json()) as AiQueryResponse | { detail?: string };
      if (!aiResponse.ok) {
        res.status(aiResponse.status).json(payload);
        return;
      }

      const data = payload as AiQueryResponse;
      if (req.user) {
        await prisma.queryHistory.create({
          data: {
            userId: req.user.userId,
            question: question.trim(),
            sql: data.sql,
            summary: data.summary,
            chartType: data.chart.type,
          },
        });
      }

      res.json(data);
    } catch (err) {
      console.error("AI service proxy error:", err);
      res.status(502).json({ error: "Failed to reach AI service" });
    }
  }
);

queryRouter.get(
  "/history",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const history = await prisma.queryHistory.findMany({
      where: { userId: req.user.userId },
      orderBy: { createdAt: "desc" },
      take: 25,
    });

    res.json({ history });
  }
);
