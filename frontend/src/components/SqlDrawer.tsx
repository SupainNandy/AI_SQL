import { Code2, ChevronDown, ChevronUp } from "lucide-react";
import { useState } from "react";

interface SqlDrawerProps {
  sql: string;
  rows: Record<string, unknown>[];
  retriesUsed: number;
}

export function SqlDrawer({ sql, rows, retriesUsed }: SqlDrawerProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full items-center justify-between px-4 py-3 text-sm font-medium text-slate-700 hover:text-slate-950"
      >
        <span className="flex items-center gap-2">
          <Code2 className="h-4 w-4 text-blue-600" />
          View SQL &amp; Raw Data ({rows.length} rows, {retriesUsed} retries)
        </span>
        {open ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
      </button>

      {open && (
        <div className="space-y-3 border-t border-slate-200 p-4">
          <div>
            <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Executed PostgreSQL Query
            </p>
            <pre className="overflow-x-auto rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-blue-700">
              {sql}
            </pre>
          </div>
          <div>
            <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Raw JSON (First 10 Rows)
            </p>
            <pre className="max-h-60 overflow-auto rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
              {JSON.stringify(rows.slice(0, 10), null, 2)}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
