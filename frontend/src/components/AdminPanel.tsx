import {
  ChevronDown,
  ChevronRight,
  Database,
  Download,
  Gauge,
  KeyRound,
  Link2,
  PanelLeftClose,
  PanelLeftOpen,
  Play,
  Plus,
  RefreshCw,
  Search,
  Table2,
  Trash2,
  Upload,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  dropAdminTable,
  fetchAdminRateLimits,
  fetchAdminSchema,
  runAdminSql,
  type SchemaTable,
  type UserRateLimit,
} from "../api";
import { ChartRenderer } from "./ChartRenderer";
import { SqlEditor } from "./SqlEditor";

interface AdminPanelProps {
  token: string;
}

const CREATE_TEMPLATE = `CREATE TABLE IF NOT EXISTS campaigns (
  id SERIAL PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  budget NUMERIC(10, 2) NOT NULL,
  created_at DATE NOT NULL DEFAULT CURRENT_DATE
);`;

const INSERT_TEMPLATE = `INSERT INTO campaigns (name, budget)
VALUES ('Q4 Holiday Sale', 15000.00);`;

export function AdminPanel({ token }: AdminPanelProps) {
  const [databaseName, setDatabaseName] = useState<string>("analytics_db");
  const [tables, setTables] = useState<SchemaTable[]>([]);
  const [dbExpanded, setDbExpanded] = useState(true);
  const [expandedTables, setExpandedTables] = useState<Record<string, boolean>>({});
  const [tableSearch, setTableSearch] = useState("");
  const [selectedTable, setSelectedTable] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [sql, setSql] = useState<string>(CREATE_TEMPLATE);
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [rowFilter, setRowFilter] = useState("");
  const [execMs, setExecMs] = useState<number | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showQuotas, setShowQuotas] = useState(false);
  const [quotas, setQuotas] = useState<UserRateLimit[]>([]);

  async function loadQuotas() {
    try {
      const list = await fetchAdminRateLimits(token);
      setQuotas(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load quotas");
    }
  }

  async function loadTables() {
    try {
      const schema = await fetchAdminSchema(token);
      setDatabaseName(schema.database);
      setTables(schema.tables);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load schema");
    }
  }

  function toggleTableExpand(tableName: string) {
    setExpandedTables((prev) => ({ ...prev, [tableName]: !prev[tableName] }));
  }

  useEffect(() => {
    void loadTables();
  }, [token]);

  async function executeSql(queryText?: string) {
    const q = (queryText ?? sql).trim();
    if (!q) return;
    setError(null);
    setStatusMsg(null);
    const t0 = performance.now();
    try {
      const res = await runAdminSql(q, token);
      const elapsed = Math.round(performance.now() - t0);
      setExecMs(elapsed);
      setRows(res.rows);
      setStatusMsg(
        `${res.rowCount ?? res.rows.length} row(s) returned • ${elapsed}ms • Executed ${res.command || "SQL"}`
      );
      await loadTables();
    } catch (err) {
      setError(err instanceof Error ? err.message : "SQL error");
    }
  }

  async function handleDrop(tableName: string) {
    if (!window.confirm(`Drop table "${tableName}"? This cannot be undone.`)) {
      return;
    }
    setError(null);
    try {
      await dropAdminTable(tableName, token);
      setStatusMsg(`Dropped table "${tableName}"`);
      setRows([]);
      if (selectedTable === tableName) setSelectedTable(null);
      await loadTables();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Drop failed");
    }
  }

  const filteredTables = useMemo(
    () =>
      tables.filter(
        (t) =>
          t.table_name.toLowerCase().includes(tableSearch.toLowerCase()) ||
          t.columns.some((c) =>
            c.column_name.toLowerCase().includes(tableSearch.toLowerCase())
          )
      ),
    [tables, tableSearch]
  );

  const filteredRows = useMemo(() => {
    if (!rowFilter.trim()) return rows;
    const needle = rowFilter.toLowerCase();
    return rows.filter((r) =>
      Object.values(r).some((v) => String(v ?? "").toLowerCase().includes(needle))
    );
  }, [rows, rowFilter]);

  function exportFile(format: "csv" | "json") {
    if (filteredRows.length === 0) return;
    let content = "";
    let mime = "application/json";
    if (format === "json") {
      content = JSON.stringify(filteredRows, null, 2);
    } else {
      mime = "text/csv";
      const cols = Object.keys(filteredRows[0]);
      const lines = [
        cols.join(","),
        ...filteredRows.map((r) =>
          cols.map((c) => JSON.stringify(String(r[c] ?? ""))).join(",")
        ),
      ];
      content = lines.join("\n");
    }
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `query-export.${format}`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="flex min-h-[calc(100vh-110px)] w-full gap-4 bg-zinc-950 text-zinc-100">
      {/* Left Sidebar: 260px Collapsible Schema Explorer */}
      {sidebarOpen ? (
        <aside className="flex w-[260px] shrink-0 flex-col justify-between rounded-xl border border-zinc-800 bg-[#111114] p-4 transition-all">
          <div>
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Schema Explorer
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => void loadTables()}
                  className="rounded-md p-1 text-zinc-400 transition-colors hover:bg-zinc-900 hover:text-zinc-100"
                  title="Refresh tables"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setSidebarOpen(false)}
                  className="rounded-md p-1 text-zinc-400 transition-colors hover:bg-zinc-900 hover:text-zinc-100"
                  title="Collapse sidebar"
                >
                  <PanelLeftClose className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="relative mb-3">
              <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-zinc-400" />
              <input
                type="text"
                value={tableSearch}
                onChange={(e) => setTableSearch(e.target.value)}
                placeholder="Search tables, views..."
                className="w-full rounded-lg border border-zinc-800 bg-zinc-900 py-1.5 pl-8 pr-3 text-xs text-zinc-100 placeholder-zinc-400 transition-colors focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
            </div>

            <div className="mb-1">
              <button
                type="button"
                onClick={() => setDbExpanded((prev) => !prev)}
                className="flex w-full items-center gap-1.5 rounded-lg px-2 py-1.5 text-left text-xs font-semibold text-zinc-100 transition-colors hover:bg-zinc-900"
              >
                {dbExpanded ? (
                  <ChevronDown className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                )}
                <Database className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                <span className="truncate">{databaseName}</span>
                <span className="ml-auto rounded bg-zinc-900 px-1.5 py-0.5 text-[10px] text-zinc-400">
                  {filteredTables.length}
                </span>
              </button>
            </div>

            {dbExpanded && (
              <ul className="ml-2 space-y-1 border-l border-zinc-800 pl-2">
                {filteredTables.map((tbl) => {
                  const active = selectedTable === tbl.table_name;
                  const isExpanded = Boolean(expandedTables[tbl.table_name]);
                  return (
                    <li key={tbl.table_name}>
                      <div
                        className={`flex items-center justify-between rounded-lg px-2 py-1.5 text-xs font-medium transition-colors ${
                          active
                            ? "bg-indigo-500/15 text-indigo-400"
                            : "text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => toggleTableExpand(tbl.table_name)}
                          className="mr-1 rounded p-0.5 text-zinc-500 hover:text-zinc-100"
                          title={isExpanded ? "Collapse columns" : "Expand columns"}
                        >
                          {isExpanded ? (
                            <ChevronDown className="h-3 w-3" />
                          ) : (
                            <ChevronRight className="h-3 w-3" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedTable(tbl.table_name);
                            const q = `SELECT * FROM "${tbl.table_name}" LIMIT 50;`;
                            setSql(q);
                            void executeSql(q);
                          }}
                          className="flex flex-1 items-center gap-1.5 truncate text-left"
                        >
                          <Table2 className="h-3.5 w-3.5 shrink-0 text-indigo-400" />
                          <span className="truncate">{tbl.table_name}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDrop(tbl.table_name)}
                          className="rounded p-1 text-zinc-500 transition-colors hover:bg-rose-500/10 hover:text-rose-400"
                          title={`Drop ${tbl.table_name}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      {isExpanded && (
                        <ul className="ml-4 mt-1 space-y-0.5 border-l border-zinc-800/80 pl-2">
                          {tbl.columns.map((col) => (
                            <li
                              key={col.column_name}
                              className="flex items-center justify-between gap-1 rounded px-1.5 py-1 text-[11px] text-zinc-400 hover:bg-zinc-900/60 hover:text-zinc-200"
                              title={
                                col.foreign_key
                                  ? `FK → ${col.foreign_key.table}.${col.foreign_key.column}`
                                  : `${col.column_name} (${col.data_type})`
                              }
                            >
                              <div className="flex min-w-0 items-center gap-1">
                                {col.is_primary_key ? (
                                  <KeyRound className="h-3 w-3 shrink-0 text-amber-400" />
                                ) : col.foreign_key ? (
                                  <Link2 className="h-3 w-3 shrink-0 text-indigo-400" />
                                ) : (
                                  <span className="inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-zinc-700" />
                                )}
                                <span className="truncate font-mono text-zinc-200">
                                  {col.column_name}
                                </span>
                              </div>
                              <div className="flex shrink-0 items-center gap-1">
                                {col.is_primary_key && (
                                  <span className="rounded border border-amber-500/20 bg-amber-500/10 px-1 text-[9px] font-semibold text-amber-400">
                                    PK
                                  </span>
                                )}
                                {col.foreign_key && (
                                  <span className="rounded border border-indigo-500/20 bg-indigo-500/10 px-1 text-[9px] font-semibold text-indigo-400">
                                    FK
                                  </span>
                                )}
                                {col.is_unique && !col.is_primary_key && (
                                  <span className="rounded border border-emerald-500/20 bg-emerald-500/10 px-1 text-[9px] font-semibold text-emerald-400">
                                    UK
                                  </span>
                                )}
                                <span className="text-[10px] text-zinc-500">
                                  {col.data_type.replace("character varying", "varchar")}
                                </span>
                              </div>
                            </li>
                          ))}
                        </ul>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="mt-4 border-t border-zinc-800 pt-3 text-[11px] text-zinc-400">
            {tables.length} tables • PostgreSQL 16 • Connected
          </div>
        </aside>
      ) : (
        <div className="flex shrink-0 flex-col items-center rounded-xl border border-zinc-800 bg-[#111114] p-2">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="rounded-md p-1.5 text-zinc-400 transition-colors hover:bg-zinc-900 hover:text-zinc-100"
            title="Expand Schema Explorer"
          >
            <PanelLeftOpen className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Right Workspace: SQL Editor + Results */}
      <div className="min-w-0 flex-1 space-y-4">
        <div className="rounded-xl border border-zinc-800 bg-[#111114] p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-zinc-100">
              {selectedTable ? `Query (${selectedTable})` : "Admin SQL Console"}
            </span>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setSql(CREATE_TEMPLATE)}
                className="flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-xs font-medium text-zinc-100 transition-colors hover:bg-zinc-800"
              >
                <Plus className="h-3.5 w-3.5 text-zinc-400" /> Create Table
              </button>
              <button
                type="button"
                onClick={() => setSql(INSERT_TEMPLATE)}
                className="flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-xs font-medium text-zinc-100 transition-colors hover:bg-zinc-800"
              >
                <Plus className="h-3.5 w-3.5 text-zinc-400" /> Insert Data
              </button>
              <label className="flex cursor-pointer items-center gap-1 rounded-lg border border-amber-500/20 bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-400 transition-colors hover:bg-amber-500/20">
                <Upload className="h-3.5 w-3.5" /> Import CSV
                <input
                  type="file"
                  accept=".csv"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const tbl = file.name.replace(/\.csv$/i, "").replace(/[^a-zA-Z0-9_]/g, "_");
                    const reader = new FileReader();
                    reader.onload = () => {
                      const text = String(reader.result ?? "").trim();
                      const lines = text.split(/\r?\n/).filter(Boolean);
                      if (lines.length < 2) return;
                      const cols = lines[0]
                        .split(",")
                        .map((c) => c.trim().replace(/[^a-zA-Z0-9_]/g, "_"));
                      const createSql = `CREATE TABLE IF NOT EXISTS "${tbl}" (${cols
                        .map((c) => `"${c}" TEXT`)
                        .join(", ")});`;
                      const valuesSql = lines
                        .slice(1)
                        .map(
                          (line) =>
                            `(${line
                              .split(",")
                              .map((v) => `'${v.trim().replace(/'/g, "''")}'`)
                              .join(", ")})`
                        )
                        .join(",\n");
                      const fullSql = `${createSql}\nINSERT INTO "${tbl}" (${cols
                        .map((c) => `"${c}"`)
                        .join(", ")}) VALUES\n${valuesSql};`;
                      setSql(fullSql);
                      void executeSql(fullSql);
                    };
                    reader.readAsText(file);
                  }}
                />
              </label>
              <button
                type="button"
                onClick={() => {
                  const next = !showQuotas;
                  setShowQuotas(next);
                  if (next) void loadQuotas();
                }}
                className={`flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                  showQuotas
                    ? "border-indigo-500/40 bg-indigo-500/15 text-indigo-400"
                    : "border-zinc-800 bg-zinc-900 text-zinc-100 hover:bg-zinc-800"
                }`}
              >
                <Gauge className="h-3.5 w-3.5" /> User Quotas
              </button>
              <button
                type="button"
                onClick={() => void executeSql()}
                className="flex items-center gap-1.5 rounded-lg bg-indigo-500 px-3.5 py-1 text-xs font-semibold text-white transition-colors hover:bg-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <Play className="h-3.5 w-3.5" /> Run Query
                {execMs !== null && <span className="ml-1 text-indigo-100">{execMs}ms</span>}
              </button>
            </div>
          </div>

          <SqlEditor value={sql} onChange={setSql} rows={8} />
        </div>

        {statusMsg && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-4 py-2.5 text-xs font-medium text-emerald-400">
            <span>{statusMsg}</span>
            {rows.length > 0 && (
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={rowFilter}
                  onChange={(e) => setRowFilter(e.target.value)}
                  placeholder="Filter rows..."
                  className="rounded-md border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-xs text-zinc-100 placeholder-zinc-400 transition-colors focus:border-indigo-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => exportFile("csv")}
                  className="flex items-center gap-1 rounded-md border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-xs text-zinc-100 transition-colors hover:bg-zinc-800"
                >
                  <Download className="h-3 w-3 text-zinc-400" /> Export CSV
                </button>
                <button
                  type="button"
                  onClick={() => exportFile("json")}
                  className="flex items-center gap-1 rounded-md border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-xs text-zinc-100 transition-colors hover:bg-zinc-800"
                >
                  <Download className="h-3 w-3 text-zinc-400" /> Export JSON
                </button>
              </div>
            )}
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-rose-500/20 bg-rose-500/10 px-4 py-2.5 text-sm text-rose-400">
            {error}
          </div>
        )}

        {showQuotas && (
          <div className="overflow-hidden rounded-xl border border-zinc-800 bg-[#111114]">
            <div className="flex items-center justify-between border-b border-zinc-800 bg-zinc-900 px-4 py-2.5">
              <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                User AI Query Quotas (Hourly Rate Limit)
              </span>
              <button
                type="button"
                onClick={() => void loadQuotas()}
                className="rounded p-1 text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-zinc-100"
                title="Refresh quotas"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-zinc-800 bg-zinc-900/50 uppercase tracking-wider text-zinc-400">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">User</th>
                    <th className="px-4 py-2.5 font-semibold">Role</th>
                    <th className="px-4 py-2.5 font-semibold">Usage</th>
                    <th className="px-4 py-2.5 font-semibold">Remaining</th>
                    <th className="px-4 py-2.5 font-semibold">Reset In</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/80">
                  {quotas.map((q) => {
                    const pct = Math.min(100, Math.round((q.used / Math.max(1, q.limit)) * 100));
                    const exhausted = q.remaining === 0;
                    return (
                      <tr key={q.userId} className="transition-colors hover:bg-zinc-900">
                        <td className="px-4 py-2.5 text-zinc-100">
                          <div className="font-medium">{q.name ?? q.email}</div>
                          <div className="text-[11px] text-zinc-400">{q.email}</div>
                        </td>
                        <td className="px-4 py-2.5">
                          <span className="rounded-full border border-indigo-500/20 bg-indigo-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase text-indigo-400">
                            {q.role}
                          </span>
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-zinc-100">
                              {q.used} / {q.limit}
                            </span>
                            <div className="h-1.5 w-20 overflow-hidden rounded-full bg-zinc-800">
                              <div
                                className={`h-full rounded-full ${
                                  exhausted
                                    ? "bg-rose-500"
                                    : pct >= 75
                                      ? "bg-amber-500"
                                      : "bg-emerald-500"
                                }`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-2.5">
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                              exhausted
                                ? "border-rose-500/20 bg-rose-500/10 text-rose-400"
                                : "border-emerald-500/20 bg-emerald-500/10 text-emerald-400"
                            }`}
                          >
                            {q.remaining} left
                          </span>
                        </td>
                        <td className="px-4 py-2.5 font-mono text-zinc-400">
                          {q.resetInSeconds > 0
                            ? `${Math.ceil(q.resetInSeconds / 60)}m`
                            : "—"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {filteredRows.length > 0 && (
          <ChartRenderer rows={filteredRows} chart={{ type: "table", x_key: "", y_key: "" }} />
        )}
      </div>
    </div>
  );
}
