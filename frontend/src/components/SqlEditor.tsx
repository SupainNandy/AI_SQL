import { useRef, type ReactNode } from "react";

const SQL_KEYWORDS = new Set([
  "SELECT",
  "FROM",
  "WHERE",
  "INSERT",
  "INTO",
  "VALUES",
  "UPDATE",
  "SET",
  "DELETE",
  "CREATE",
  "TABLE",
  "DATABASE",
  "DROP",
  "ALTER",
  "IF",
  "NOT",
  "EXISTS",
  "PRIMARY",
  "KEY",
  "SERIAL",
  "VARCHAR",
  "NUMERIC",
  "TEXT",
  "INTEGER",
  "INT",
  "DATE",
  "TIMESTAMP",
  "BOOLEAN",
  "DEFAULT",
  "CURRENT_DATE",
  "NULL",
  "AND",
  "OR",
  "IN",
  "AS",
  "ON",
  "JOIN",
  "LEFT",
  "RIGHT",
  "INNER",
  "OUTER",
  "GROUP",
  "BY",
  "ORDER",
  "ASC",
  "DESC",
  "LIMIT",
  "OFFSET",
  "HAVING",
  "DISTINCT",
  "COUNT",
  "SUM",
  "AVG",
  "MIN",
  "MAX",
  "CASE",
  "WHEN",
  "THEN",
  "ELSE",
  "END",
  "WITH",
  "UNION",
  "ALL",
]);

const TOKEN_REGEX = /('(?:''|[^'])*'|\b\d+(?:\.\d+)?\b|\b[A-Za-z_][A-Za-z0-9_]*\b)/g;

export function highlightSqlLine(line: string): ReactNode[] {
  const parts: ReactNode[] = [];
  let lastIndex = 0;

  for (const match of line.matchAll(TOKEN_REGEX)) {
    const idx = match.index ?? 0;
    if (idx > lastIndex) {
      parts.push(line.slice(lastIndex, idx));
    }

    const token = match[0];
    if (token.startsWith("'")) {
      parts.push(
        <span key={`${idx}-str`} style={{ color: "#34D399" }}>
          {token}
        </span>
      );
    } else if (/^\d/.test(token)) {
      parts.push(
        <span key={`${idx}-num`} style={{ color: "#FBBF24" }}>
          {token}
        </span>
      );
    } else if (SQL_KEYWORDS.has(token.toUpperCase())) {
      parts.push(
        <span key={`${idx}-kw`} style={{ color: "#60A5FA" }} className="font-semibold">
          {token}
        </span>
      );
    } else {
      parts.push(token);
    }

    lastIndex = idx + token.length;
  }

  if (lastIndex < line.length) {
    parts.push(line.slice(lastIndex));
  }

  return parts.length > 0 ? parts : ["\u00A0"];
}

interface SqlEditorProps {
  value: string;
  onChange: (value: string) => void;
  rows?: number;
}

export function SqlEditor({ value, onChange, rows = 8 }: SqlEditorProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const highlightRef = useRef<HTMLPreElement>(null);
  const gutterRef = useRef<HTMLDivElement>(null);

  const lines = value.split("\n");

  function syncScroll() {
    if (!textareaRef.current) return;
    const { scrollTop, scrollLeft } = textareaRef.current;
    if (highlightRef.current) {
      highlightRef.current.scrollTop = scrollTop;
      highlightRef.current.scrollLeft = scrollLeft;
    }
    if (gutterRef.current) {
      gutterRef.current.scrollTop = scrollTop;
    }
  }

  return (
    <div className="relative flex overflow-hidden rounded-lg border border-zinc-800 bg-zinc-950 font-mono text-xs leading-6 focus-within:border-indigo-500 focus-within:ring-1 focus-within:ring-indigo-500 transition-colors">
      {/* Line numbers gutter */}
      <div
        ref={gutterRef}
        aria-hidden="true"
        className="select-none overflow-hidden border-r border-zinc-800 bg-[#111114] px-3 py-3 text-right text-zinc-600"
        style={{ minWidth: "3rem" }}
      >
        {lines.map((_, idx) => (
          <div key={idx}>{idx + 1}</div>
        ))}
      </div>

      {/* Editor area: highlighted layer + transparent textarea */}
      <div className="relative flex-1 overflow-hidden">
        <pre
          ref={highlightRef}
          aria-hidden="true"
          className="pointer-events-none m-0 overflow-hidden whitespace-pre p-3 font-mono text-xs leading-6 text-zinc-100"
          style={{ minHeight: `${rows * 1.5 + 1.5}rem` }}
        >
          {lines.map((line, idx) => (
            <div key={idx}>{highlightSqlLine(line)}</div>
          ))}
        </pre>

        <textarea
          ref={textareaRef}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onScroll={syncScroll}
          rows={rows}
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          className="absolute inset-0 h-full w-full resize-none overflow-auto whitespace-pre bg-transparent p-3 font-mono text-xs leading-6 text-transparent caret-indigo-400 selection:bg-indigo-500/30 focus:outline-none"
        />
      </div>
    </div>
  );
}
