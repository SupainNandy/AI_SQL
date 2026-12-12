import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { ChartSpec } from "../types";

const COLORS = ["#6366F1", "#10B981", "#F59E0B", "#60A5FA", "#34D399", "#F43F5E"];

const TOOLTIP_STYLE = {
  backgroundColor: "#111114",
  borderColor: "#27272A",
  color: "#F4F4F5",
  borderRadius: "8px",
  fontSize: "12px",
};

function renderCellValue(value: unknown) {
  const str = String(value ?? "");
  const lower = str.trim().toLowerCase();

  if (lower === "completed" || lower === "success") {
    return (
      <span className="inline-flex items-center rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2 py-0.5 text-xs font-medium text-emerald-400">
        {str}
      </span>
    );
  }
  if (lower === "processing" || lower === "warning") {
    return (
      <span className="inline-flex items-center rounded-full border border-amber-500/20 bg-amber-500/10 px-2 py-0.5 text-xs font-medium text-amber-400">
        {str}
      </span>
    );
  }
  if (lower === "cancelled" || lower === "error") {
    return (
      <span className="inline-flex items-center rounded-full border border-rose-500/20 bg-rose-500/10 px-2 py-0.5 text-xs font-medium text-rose-400">
        {str}
      </span>
    );
  }

  return str;
}

interface ChartRendererProps {
  rows: Record<string, unknown>[];
  chart: ChartSpec;
}

export function ChartRenderer({ rows, chart }: ChartRendererProps) {
  const [page, setPage] = useState(1);
  const pageSize = 10;

  useEffect(() => {
    setPage(1);
  }, [rows]);

  if (rows.length === 0) {
    return (
      <div className="rounded-xl border border-zinc-800 bg-[#111114] p-8 text-center text-sm text-zinc-400">
        No rows returned for this query.
      </div>
    );
  }

  if (chart.type === "table" || !chart.x_key || !chart.y_key) {
    const columns = Object.keys(rows[0]);
    const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
    const startIdx = (page - 1) * pageSize;
    const pageRows = rows.slice(startIdx, startIdx + pageSize);

    return (
      <div className="overflow-hidden rounded-xl border border-zinc-800 bg-[#111114]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-zinc-800 bg-zinc-900 text-xs uppercase tracking-wider text-zinc-400">
              <tr>
                {columns.map((col) => (
                  <th key={col} className="whitespace-nowrap px-4 py-3 font-semibold">
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/80">
              {pageRows.map((row, idx) => (
                <tr key={idx} className="transition-colors hover:bg-zinc-900">
                  {columns.map((col) => (
                    <td key={col} className="whitespace-nowrap px-4 py-2.5 text-zinc-100">
                      {renderCellValue(row[col])}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-zinc-800 bg-zinc-900 px-4 py-2.5 text-xs text-zinc-400">
            <span>
              Showing {startIdx + 1}–{Math.min(startIdx + pageSize, rows.length)} of {rows.length}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page === 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-md border border-zinc-800 bg-[#111114] px-2.5 py-1 font-medium text-zinc-100 transition-colors hover:bg-zinc-800 disabled:opacity-40"
              >
                Previous
              </button>
              <span className="font-medium text-zinc-100">
                Page {page} / {totalPages}
              </span>
              <button
                type="button"
                disabled={page === totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="rounded-md border border-zinc-800 bg-[#111114] px-2.5 py-1 font-medium text-zinc-100 transition-colors hover:bg-zinc-800 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (chart.type === "line") {
    return (
      <div className="h-80 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={rows}>
            <CartesianGrid strokeDasharray="3 3" stroke="#27272A" />
            <XAxis dataKey={chart.x_key} stroke="#A1A1AA" fontSize={12} />
            <YAxis stroke="#A1A1AA" fontSize={12} />
            <Tooltip contentStyle={TOOLTIP_STYLE} />
            <Legend />
            <Line
              type="monotone"
              dataKey={chart.y_key}
              stroke="#6366F1"
              strokeWidth={2.5}
              dot={{ r: 4, fill: "#6366F1" }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    );
  }

  if (chart.type === "pie") {
    return (
      <div className="h-80 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={rows}
              dataKey={chart.y_key}
              nameKey={chart.x_key}
              cx="50%"
              cy="50%"
              outerRadius={110}
              label
            >
              {rows.map((_, idx) => (
                <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
              ))}
            </Pie>
            <Tooltip contentStyle={TOOLTIP_STYLE} />
            <Legend />
          </PieChart>
        </ResponsiveContainer>
      </div>
    );
  }

  return (
    <div className="h-80 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows}>
          <CartesianGrid strokeDasharray="3 3" stroke="#27272A" />
          <XAxis dataKey={chart.x_key} stroke="#A1A1AA" fontSize={12} />
          <YAxis stroke="#A1A1AA" fontSize={12} />
          <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: "#18181B" }} />
          <Legend />
          <Bar dataKey={chart.y_key} fill="#6366F1" radius={[6, 6, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
