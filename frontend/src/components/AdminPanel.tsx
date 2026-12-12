import {
  ChevronRight,
  Download,
  Play,
  Plus,
  RefreshCw,
  Search,
  Table2,
  Trash2,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { dropAdminTable, fetchAdminTables, runAdminSql } from "../api";
import { ChartRenderer } from "./ChartRenderer";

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
  const [tables, setTables] = useState<string[]>([]);
  const [tableSearch, setTableSearch] = useState("");
  const [selectedTable, setSelectedTable] = useState<string | null>(null);
  const [sql, setSql] = useState<string>(CREATE_TEMPLATE);
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [rowFilter, setRowFilter] = useState("");
  const [execMs, setExecMs] = useState<number | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loadTables() {
    try {
      const list = await fetchAdminTables(token);
      setTables(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load tables");
    }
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
      tables.filter((t) =>
        t.toLowerCase().includes(tableSearch.toLowerCase())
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
    <div className="grid min-h-[calc(100vh-110px)] gap-5 rounded-2xl bg-[#0b0f19] p-5 text-slate-200 lg:grid-cols-4">
      {/* Left Sidebar: Schema Explorer */}
      <aside className="flex flex-col justify-between rounded-xl border border-slate-800 bg-[#111827] p-4">
        <div>
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Schema Explorer
            </span>
            <button
              type="button"
              onClick={() => void loadTables()}
              className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              title="Refresh tables"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="relative mb-3">
            <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-500" />
            <input
              type="text"
              value={tableSearch}
              onChange={(e) => setTableSearch(e.target.value)}
              placeholder="Search tables, views..."
              className="w-full rounded-lg border border-slate-800 bg-[#0b0f19] py-1.5 pl-8 pr-3 text-xs text-slate-200 placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <ul className="space-y-1">
            {filteredTables.map((tbl) => {
              const active = selectedTable === tbl;
              return (
                <li
                  key={tbl}
                  className={`flex items-center justify-between rounded-lg px-2.5 py-2 text-xs font-medium transition ${
                    active
                      ? "bg-indigo-500/20 text-indigo-300"
                      : "text-slate-300 hover:bg-slate-800/70"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedTable(tbl);
                      const q = `SELECT * FROM "${tbl}" LIMIT 50;`;
                      setSql(q);
                      void executeSql(q);
                    }}
                    className="flex flex-1 items-center gap-1.5 text-left"
                  >
                    <ChevronRight className="h-3.5 w-3.5 text-slate-500" />
                    <Table2 className="h-3.5 w-3.5 text-indigo-400" />
                    <span>{tbl}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDrop(tbl)}
                    className="rounded p-1 text-slate-500 hover:bg-red-500/20 hover:text-red-400"
                    title={`Drop ${tbl}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="mt-4 border-t border-slate-800 pt-3 text-[11px] text-slate-500">
          {tables.length} tables • PostgreSQL 16 • Connected
        </div>
      </aside>

      {/* Right Workspace: SQL Editor + Results */}
      <div className="space-y-4 lg:col-span-3">
        <div className="rounded-xl border border-slate-800 bg-[#111827] p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-300">
              {selectedTable ? `Query (${selectedTable})` : "Admin SQL Console"}
            </span>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setSql(CREATE_TEMPLATE)}
                className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-slate-700"
              >
                <Plus className="h-3.5 w-3.5" /> Create Table
              </button>
              <button
                type="button"
                onClick={() => setSql(INSERT_TEMPLATE)}
                className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-slate-700"
              >
                <Plus className="h-3.5 w-3.5" /> Insert Data
              </button>
              <button
                type="button"
                onClick={() => void executeSql()}
                className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1 text-xs font-semibold text-white hover:bg-indigo-500"
              >
                <Play className="h-3.5 w-3.5" /> Run Query
                {execMs !== null && (
                  <span className="ml-1 text-indigo-200">{execMs}ms</span>
                )}
              </button>
            </div>
          </div>

          <textarea
            value={sql}
            onChange={(e) => setSql(e.target.value)}
            rows={7}
            className="w-full rounded-lg border border-slate-800 bg-[#0b0f19] p-3 font-mono text-xs text-slate-100 focus:border-indigo-500 focus:outline-none"
          />
        </div>

        {statusMsg && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs font-medium text-emerald-300">
            <span>{statusMsg}</span>
            {rows.length > 0 && (
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={rowFilter}
                  onChange={(e) => setRowFilter(e.target.value)}
                  placeholder="Filter rows..."
                  className="rounded-md border border-slate-700 bg-[#0b0f19] px-2.5 py-1 text-xs text-slate-200 placeholder-slate-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => exportFile("csv")}
                  className="flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs text-slate-200 hover:bg-slate-700"
                >
                  <Download className="h-3 w-3" /> Export CSV
                </button>
                <button
                  type="button"
                  onClick={() => exportFile("json")}
                  className="flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs text-slate-200 hover:bg-slate-700"
                >
                  <Download className="h-3 w-3" /> Export JSON
                </button>
              </div>
            )}
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-sm text-red-300">
            {error}
          </div>
        )}

        {filteredRows.length > 0 && (
          <ChartRenderer
            rows={filteredRows}
            chart={{ type: "table", x_key: "", y_key: "" }}
          />
        )}
      </div>
    </div>
  );
}
