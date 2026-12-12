import type { AuthResponse, QueryResponse } from "./types";

const GATEWAY_URL =
  import.meta.env.VITE_GATEWAY_URL ?? "http://localhost:4000";

export async function loginOrRegister(
  mode: "login" | "register",
  email: string,
  password: string,
  name?: string
): Promise<AuthResponse> {
  const res = await fetch(`${GATEWAY_URL}/api/auth/${mode}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(
      mode === "register" ? { email, password, name } : { email, password }
    ),
  });
  const data = (await res.json()) as AuthResponse & { error?: string };
  if (!res.ok) {
    throw new Error(data.error ?? "Authentication failed");
  }
  return data;
}

export async function runBiQuery(
  question: string,
  token: string
): Promise<QueryResponse> {
  const res = await fetch(`${GATEWAY_URL}/api/query`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ question }),
  });
  const data = (await res.json()) as QueryResponse & {
    error?: string;
    detail?: string;
  };
  if (!res.ok) {
    throw new Error(data.error ?? data.detail ?? "Query failed");
  }
  return data;
}

export interface SchemaColumn {
  column_name: string;
  data_type: string;
  is_nullable: boolean;
  is_primary_key: boolean;
  is_unique: boolean;
  foreign_key?: { table: string; column: string };
}

export interface SchemaTable {
  table_name: string;
  columns: SchemaColumn[];
}

export interface AdminSchemaResponse {
  database: string;
  tables: SchemaTable[];
}

export async function fetchAdminSchema(
  token: string
): Promise<AdminSchemaResponse> {
  const res = await fetch(`${GATEWAY_URL}/api/admin/schema`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = (await res.json()) as AdminSchemaResponse & { error?: string };
  if (!res.ok) {
    throw new Error(data.error ?? "Failed to load schema");
  }
  return data;
}

export async function fetchAdminTables(token: string): Promise<string[]> {
  const res = await fetch(`${GATEWAY_URL}/api/admin/tables`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = (await res.json()) as {
    tables?: { table_name: string }[];
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data.error ?? "Failed to load tables");
  }
  return (data.tables ?? []).map((t) => t.table_name);
}

export async function runAdminSql(
  sql: string,
  token: string
): Promise<{ command: string; rowCount: number | null; rows: Record<string, unknown>[] }> {
  const res = await fetch(`${GATEWAY_URL}/api/admin/sql`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ sql }),
  });
  const data = (await res.json()) as {
    command: string;
    rowCount: number | null;
    rows: Record<string, unknown>[];
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data.error ?? "SQL execution failed");
  }
  return data;
}

export interface UserRateLimit {
  userId: number;
  email: string;
  name: string | null;
  role: string;
  used: number;
  limit: number;
  remaining: number;
  resetInSeconds: number;
}

export async function fetchAdminRateLimits(
  token: string
): Promise<UserRateLimit[]> {
  const res = await fetch(`${GATEWAY_URL}/api/admin/rate-limits`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = (await res.json()) as {
    users?: UserRateLimit[];
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data.error ?? "Failed to load rate limits");
  }
  return data.users ?? [];
}

export async function dropAdminTable(
  tableName: string,
  token: string
): Promise<void> {
  const res = await fetch(`${GATEWAY_URL}/api/admin/tables/${tableName}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = (await res.json()) as { error?: string };
  if (!res.ok) {
    throw new Error(data.error ?? "Failed to drop table");
  }
}
