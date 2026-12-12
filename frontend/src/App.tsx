import { Database, LogOut, Send, Shield, Sparkles } from "lucide-react";
import { useState, type FormEvent } from "react";
import { loginOrRegister, runBiQuery } from "./api";
import { AdminPanel } from "./components/AdminPanel";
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
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
        <form
          onSubmit={handleAuth}
          className="w-full max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-8 shadow-sm"
        >
          <div className="flex items-center gap-2.5 text-blue-600">
            <Database className="h-6 w-6" />
            <h1 className="text-xl font-bold text-slate-900">AI SQL &amp; BI Copilot</h1>
          </div>
          <p className="text-sm text-slate-500">
            {authMode === "login" ? "Sign in to query analytics_db" : "Create an analyst account"}
          </p>

          {authError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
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
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          )}
          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
          />
          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
          />

          <button
            type="submit"
            className="w-full rounded-lg bg-blue-600 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
          >
            {authMode === "login" ? "Sign In" : "Register"}
          </button>

          <button
            type="button"
            onClick={() => setAuthMode((m) => (m === "login" ? "register" : "login"))}
            className="w-full text-center text-xs text-slate-500 hover:text-blue-600"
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
    <div className="min-h-screen bg-[#0b0f19] text-slate-100">
      <header className="border-b border-slate-800 bg-[#111827] px-6 py-3.5">
        <div className="mx-auto flex w-full max-w-[1600px] items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2.5">
              <Database className="h-5 w-5 text-indigo-400" />
              <span className="font-semibold text-white">AI SQL &amp; BI Copilot</span>
            </div>
            {user?.role === "admin" && (
              <div className="flex rounded-lg border border-slate-800 bg-[#0b0f19] p-0.5 text-xs font-medium">
                <button
                  type="button"
                  onClick={() => setActiveTab("copilot")}
                  className={`rounded-md px-3 py-1 ${
                    activeTab === "copilot"
                      ? "bg-indigo-600 text-white"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  BI Copilot
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("admin")}
                  className={`flex items-center gap-1 rounded-md px-3 py-1 ${
                    activeTab === "admin"
                      ? "bg-indigo-600 text-white"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  <Shield className="h-3 w-3" /> Admin Console
                </button>
              </div>
            )}
          </div>
          <div className="flex items-center gap-3 text-sm text-slate-300">
            <span className="font-medium text-white">{user?.name ?? user?.email}</span>
            <span className="rounded-full bg-indigo-500/20 px-2.5 py-0.5 text-xs font-semibold uppercase text-indigo-300">
              {user?.role ?? "analyst"}
            </span>
            <button
              type="button"
              onClick={handleLogout}
              className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-slate-700"
            >
              <LogOut className="h-3.5 w-3.5" /> Logout
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1600px] space-y-6 p-6">
        {user?.role === "admin" && activeTab === "admin" ? (
          <AdminPanel token={token} />
        ) : (
          <>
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
            className="flex-1 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 placeholder-slate-400 shadow-sm focus:border-blue-600 focus:outline-none"
          />
          <button
            type="submit"
            disabled={Boolean(status)}
            className="flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50"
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
              className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 shadow-sm hover:border-blue-400 hover:text-blue-700"
            >
              {p}
            </button>
          ))}
        </div>

        {status && (
          <div className="flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-700">
            <Sparkles className="h-4 w-4 animate-pulse" />
            {status}
          </div>
        )}

        {queryError && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {queryError}
          </div>
        )}

        {result && (
          <div className="space-y-4">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">
                AI Business Insight
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-700">{result.summary}</p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <ChartRenderer rows={result.rows} chart={result.chart} />
            </div>

            <SqlDrawer
              sql={result.sql}
              rows={result.rows}
              retriesUsed={result.retries_used}
            />
          </div>
        )}
          </>
        )}
      </main>
    </div>
  );
}
