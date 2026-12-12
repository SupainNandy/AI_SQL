export type ChartType = "bar" | "line" | "pie" | "table";

export interface ChartSpec {
  type: ChartType;
  x_key: string;
  y_key: string;
}

export interface QueryResponse {
  sql: string;
  rows: Record<string, unknown>[];
  summary: string;
  chart: ChartSpec;
  retries_used: number;
}

export interface AuthUser {
  id: number;
  email: string;
  name: string;
  role: string;
}

export interface AuthResponse {
  user: AuthUser;
  token: string;
}
