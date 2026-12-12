import type { NextFunction, Response } from "express";
import { config } from "../config";
import { redis } from "../lib/redis";
import type { AuthenticatedRequest } from "./auth";

const WINDOW_SECONDS = 3600;

export async function rateLimitQueries(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const userId = req.user?.userId;
  if (!userId) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const key = `ratelimit:query:user:${userId}`;
  try {
    const count = await redis.incr(key);
    if (count === 1) {
      await redis.expire(key, WINDOW_SECONDS);
    }

    res.setHeader("X-RateLimit-Limit", String(config.rateLimitMaxPerHour));
    res.setHeader(
      "X-RateLimit-Remaining",
      String(Math.max(0, config.rateLimitMaxPerHour - count))
    );

    if (count > config.rateLimitMaxPerHour) {
      res.status(429).json({
        error: `Rate limit exceeded. Max ${config.rateLimitMaxPerHour} AI queries per hour.`,
      });
      return;
    }
    next();
  } catch (err) {
    console.error("Redis rate limiter error:", err);
    next();
  }
}
