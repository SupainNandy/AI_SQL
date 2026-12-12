import dotenv from "dotenv";

dotenv.config();

export const config = {
  port: Number(process.env.PORT ?? 4000),
  appDatabaseUrl:
    process.env.APP_DATABASE_URL ??
    "postgresql://app_user:app_user_dev_pw@localhost:5432/app_db?schema=public",
  analyticsAdminUrl:
    process.env.ANALYTICS_ADMIN_URL ??
    "postgresql://copilot_admin:copilot_admin_dev_pw@localhost:5432/analytics_db",
  redisUrl: process.env.REDIS_URL ?? "redis://localhost:6379/0",
  aiServiceUrl: process.env.AI_SERVICE_URL ?? "http://localhost:8000",
  jwtSecret: process.env.JWT_SECRET ?? "dev_super_secret_change_in_prod",
  rateLimitMaxPerHour: Number(process.env.RATE_LIMIT_MAX_PER_HOUR ?? 20),
} as const;
