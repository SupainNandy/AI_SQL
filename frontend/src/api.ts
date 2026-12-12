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
