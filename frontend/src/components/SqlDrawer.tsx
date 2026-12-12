import { Code2, ChevronDown, ChevronUp } from "lucide-react";
import { useState } from "react";
import { highlightSqlLine } from "./SqlEditor";

interface SqlDrawerProps {
  sql: string;
  rows: Record<string, unknown>[];
  retriesUsed: number;
}

export function SqlDrawer({ sql, rows, retriesUsed }: SqlDrawerProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="rounded-xl border border-zinc-800 bg-[#111114]">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full items-center justify-between px-4 py-3 text-sm font-medium text-zinc-100 transition-colors hover:bg-zinc-900/60"
      >
        <span className="flex items-center gap-2">
          <Code2 className="h-4 w-4 text-indigo-400" />
          View SQL &amp; Raw Data ({rows.length} rows, {retriesUsed} retries)
        </span>
        {open ? (
          <ChevronUp className="h-4 w-4 text-zinc-400" />
        ) : (
          <ChevronDown className="h-4 w-4 text-zinc-400" />
        )}
      </button>

      {open && (
        <div className="space-y-3 border-t border-zinc-800 p-4">
          <div>
            <p className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Executed PostgreSQL Query
            </p>
            <pre className="overflow-x-auto rounded-lg border border-zinc-800 bg-zinc-950 p-3 font-mono text-xs leading-6 text-zinc-100">
              {sql.split("\n").map((line, idx) => (
                <div key={idx}>{highlightSqlLine(line)}</div>
              ))}
            </pre>
          </div>
          <div>
            <p className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Raw JSON (First 10 Rows)
            </p>
            <pre className="max-h-60 overflow-auto rounded-lg border border-zinc-800 bg-zinc-950 p-3 font-mono text-xs text-zinc-300">
              {JSON.stringify(rows.slice(0, 10), null, 2)}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
