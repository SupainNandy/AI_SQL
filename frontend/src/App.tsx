import { LogOut, Send, Shield, Sparkles } from "lucide-react";
import { useState, type FormEvent } from "react";
import { loginOrRegister, runBiQuery } from "./api";
import { AdminPanel } from "./components/AdminPanel";
import { BrandLogo } from "./components/BrandLogo";
import { ChartRenderer } from "./components/ChartRenderer";
import { SqlDrawer } from "./components/SqlDrawer";
import type { AuthUser, QueryResponse } from "./types";

const SAMPLE_PROMPTS = [
  "What are the top 5 product categories by total revenue?",
  "Show monthly completed order revenue for the last 6 months",
  "Revenue breakdown by customer segment",
  "Who are the top 10 customers by total spend?",
];

export default function App() {
  const [token, setToken] = useState<string>(() => localStorage.getItem("token") ?? "");
  const [user, setUser] = useState<AuthUser | null>(() => {
    const raw = localStorage.getItem("user");
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  });

  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);

  const [question, setQuestion] = useState("");
  const [activeTab, setActiveTab] = useState<"copilot" | "admin">("copilot");
  const [status, setStatus] = useState<string | null>(null);
  const [queryError, setQueryError] = useState<string | null>(null);
  const [result, setResult] = useState<QueryResponse | null>(null);

  async function handleAuth(e: FormEvent) {
    e.preventDefault();
    setAuthError(null);
    try {
      const data = await loginOrRegister(authMode, email, password, name);
      localStorage.setItem("token", data.token);
      localStorage.setItem("user", JSON.stringify(data.user));
      setToken(data.token);
      setUser(data.user);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Auth failed");
    }
  }

  function handleLogout() {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setToken("");
    setUser(null);
    setResult(null);
  }

  async function handleAsk(promptText?: string) {
    const q = (promptText ?? question).trim();
    if (!q || !token) return;
    setQuestion(q);
    setQueryError(null);
    setStatus("Generating SQL, validating AST & executing...");
    try {
      const data = await runBiQuery(q, token);
      setResult(data);
    } catch (err) {
      setQueryError(err instanceof Error ? err.message : "Query failed");
    } finally {
      setStatus(null);
    }
  }

  if (!token) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-950 p-4 text-zinc-100">
        <form
          onSubmit={handleAuth}
          className="w-full max-w-md space-y-4 rounded-xl border border-zinc-800 bg-[#111114] p-8 shadow-2xl"
        >
          <div className="flex items-center gap-2.5">
            <BrandLogo className="h-8 w-8" />
            <h1 className="text-xl font-semibold tracking-tight text-zinc-100">
              AI SQL &amp; BI Copilot
            </h1>
          </div>
          <p className="text-sm text-zinc-400">
            {authMode === "login" ? "Sign in to query analytics_db" : "Create an analyst account"}
          </p>

          {authError && (
            <div className="rounded-lg border border-rose-500/20 bg-rose-500/10 px-3 py-2 text-sm text-rose-400">
              {authError}
            </div>
          )}

          {authMode === "register" && (
            <input
              type="text"
              placeholder="Full Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 placeholder-zinc-400 transition-colors focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          )}
          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 placeholder-zinc-400 transition-colors focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 placeholder-zinc-400 transition-colors focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />

          <button
            type="submit"
            className="w-full rounded-lg bg-indigo-500 py-2.5 text-sm font-medium text-white transition-colors hover:bg-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 focus:ring-offset-[#111114]"
          >
            {authMode === "login" ? "Sign In" : "Register"}
          </button>

          <button
            type="button"
            onClick={() => setAuthMode((m) => (m === "login" ? "register" : "login"))}
            className="w-full text-center text-xs text-zinc-400 transition-colors hover:text-zinc-100"
          >
            {authMode === "login"
              ? "Need an account? Register"
              : "Already have an account? Sign In"}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full bg-zinc-950 text-zinc-100">
      <header className="border-b border-zinc-800 bg-[#111114] px-6 py-3">
        <div className="flex w-full items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2.5">
              <BrandLogo className="h-7 w-7" />
              <span className="font-semibold tracking-tight text-zinc-100">
                AI SQL &amp; BI Copilot
              </span>
            </div>
            {user?.role === "admin" && (
              <div className="flex rounded-lg border border-zinc-800 bg-zinc-950 p-0.5 text-xs font-medium">
                <button
                  type="button"
                  onClick={() => setActiveTab("copilot")}
                  className={`rounded-md px-3 py-1 transition-colors ${
                    activeTab === "copilot"
                      ? "bg-indigo-500 text-white"
                      : "text-zinc-400 hover:text-zinc-100"
                  }`}
                >
                  BI Copilot
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("admin")}
                  className={`flex items-center gap-1.5 rounded-md px-3 py-1 transition-colors ${
                    activeTab === "admin"
                      ? "bg-indigo-500 text-white"
                      : "text-zinc-400 hover:text-zinc-100"
                  }`}
                >
                  <Shield className="h-3 w-3" /> Admin Console
                </button>
              </div>
            )}
          </div>
          <div className="flex items-center gap-3 text-sm text-zinc-400">
            <span className="font-medium text-zinc-100">{user?.name ?? user?.email}</span>
            <span className="rounded-full border border-indigo-500/20 bg-indigo-500/10 px-2.5 py-0.5 text-xs font-medium uppercase text-indigo-400">
              {user?.role ?? "analyst"}
            </span>
            <button
              type="button"
              onClick={handleLogout}
              className="flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-xs font-medium text-zinc-100 transition-colors hover:bg-zinc-800"
            >
              <LogOut className="h-3.5 w-3.5 text-zinc-400" /> Logout
            </button>
          </div>
        </div>
      </header>

      <main className="w-full space-y-6 p-6">
        {user?.role === "admin" && activeTab === "admin" ? (
          <AdminPanel token={token} />
        ) : (
          <div className="mx-auto w-full max-w-6xl space-y-6">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleAsk();
              }}
              className="flex gap-2.5"
            >
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Ask a plain-English question about your business data..."
                className="flex-1 rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-3 text-sm text-zinc-100 placeholder-zinc-400 transition-colors focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
              <button
                type="submit"
                disabled={Boolean(status)}
                className="flex items-center gap-2 rounded-xl bg-indigo-500 px-5 py-3 text-sm font-medium text-white transition-colors hover:bg-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-50"
              >
                <Send className="h-4 w-4" /> Ask
              </button>
            </form>

            <div className="flex flex-wrap gap-2">
              {SAMPLE_PROMPTS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => void handleAsk(p)}
                  className="rounded-full border border-zinc-800 bg-[#111114] px-3 py-1.5 text-xs font-medium text-zinc-400 transition-colors hover:border-zinc-700 hover:bg-zinc-900 hover:text-zinc-100"
                >
                  {p}
                </button>
              ))}
            </div>

            {status && (
              <div className="flex items-center gap-2 rounded-xl border border-amber-500/20 bg-amber-500/10 px-4 py-3 text-sm text-amber-400">
                <Sparkles className="h-4 w-4 animate-pulse" />
                {status}
              </div>
            )}

            {queryError && (
              <div className="rounded-xl border border-rose-500/20 bg-rose-500/10 px-4 py-3 text-sm text-rose-400">
                {queryError}
              </div>
            )}

            {result && (
              <div className="space-y-4">
                <div className="rounded-xl border border-zinc-800 bg-[#111114] p-5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-indigo-400">
                    AI Business Insight
                  </p>
                  <p className="mt-1.5 text-sm leading-relaxed text-zinc-100">{result.summary}</p>
                </div>

                <div className="rounded-xl border border-zinc-800 bg-[#111114] p-5">
                  <ChartRenderer rows={result.rows} chart={result.chart} />
                </div>

                <SqlDrawer
                  sql={result.sql}
                  rows={result.rows}
                  retriesUsed={result.retries_used}
                />
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
