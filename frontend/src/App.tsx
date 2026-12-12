import { Database, LogOut, Send, Sparkles } from "lucide-react";
import { useState, type FormEvent } from "react";
import { loginOrRegister, runBiQuery } from "./api";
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
      <div className="flex min-h-screen items-center justify-center bg-slate-950 p-4">
        <form
          onSubmit={handleAuth}
          className="w-full max-w-md space-y-4 rounded-2xl border border-slate-800 bg-slate-900/80 p-8 shadow-xl"
        >
          <div className="flex items-center gap-2 text-sky-400">
            <Database className="h-6 w-6" />
            <h1 className="text-xl font-bold text-white">AI SQL &amp; BI Copilot</h1>
          </div>
          <p className="text-sm text-slate-400">
            {authMode === "login" ? "Sign in to query analytics_db" : "Create an analyst account"}
          </p>

          {authError && (
            <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-300">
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
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
            />
          )}
          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
          />
          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
          />

          <button
            type="submit"
            className="w-full rounded-lg bg-sky-500 py-2.5 text-sm font-semibold text-slate-950 hover:bg-sky-400"
          >
            {authMode === "login" ? "Sign In" : "Register"}
          </button>

          <button
            type="button"
            onClick={() => setAuthMode((m) => (m === "login" ? "register" : "login"))}
            className="w-full text-center text-xs text-slate-400 hover:text-sky-400"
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
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800 bg-slate-900/60 px-6 py-4">
        <div className="mx-auto flex max-w-5xl items-center justify-between">
          <div className="flex items-center gap-2">
            <Database className="h-5 w-5 text-sky-400" />
            <span className="font-semibold text-white">AI SQL &amp; BI Copilot</span>
          </div>
          <div className="flex items-center gap-4 text-sm text-slate-400">
            <span>{user?.name ?? user?.email}</span>
            <button
              type="button"
              onClick={handleLogout}
              className="flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800"
            >
              <LogOut className="h-3.5 w-3.5" /> Logout
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 p-6">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleAsk();
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask a plain-English question about your business data..."
            className="flex-1 rounded-xl border border-slate-800 bg-slate-900 px-4 py-3 text-sm text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={Boolean(status)}
            className="flex items-center gap-2 rounded-xl bg-sky-500 px-5 py-3 text-sm font-semibold text-slate-950 hover:bg-sky-400 disabled:opacity-50"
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
              className="rounded-full border border-slate-800 bg-slate-900/70 px-3 py-1.5 text-xs text-slate-300 hover:border-sky-500/50 hover:text-white"
            >
              {p}
            </button>
          ))}
        </div>

        {status && (
          <div className="flex items-center gap-2 rounded-xl border border-sky-500/30 bg-sky-500/10 px-4 py-3 text-sm text-sky-300">
            <Sparkles className="h-4 w-4 animate-pulse" />
            {status}
          </div>
        )}

        {queryError && (
          <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300">
            {queryError}
          </div>
        )}

        {result && (
          <div className="space-y-4">
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-sky-400">
                AI Business Insight
              </p>
              <p className="mt-1 text-sm leading-relaxed text-slate-200">{result.summary}</p>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
              <ChartRenderer rows={result.rows} chart={result.chart} />
            </div>

            <SqlDrawer
              sql={result.sql}
              rows={result.rows}
              retriesUsed={result.retries_used}
            />
          </div>
        )}
      </main>
    </div>
  );
}
