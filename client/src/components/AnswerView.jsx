import { useState } from "react";

const LABEL = { VERIFIED: "Verified", INFERRED: "Inferred", CONTRADICTED: "Contradicts source or user premise" };

// Colour plus a different underline style per status, so meaning never depends on colour alone.
const MARK = {
  VERIFIED:
    "bg-emerald-100 hover:bg-emerald-200 dark:bg-emerald-400/15 dark:hover:bg-emerald-400/25 underline decoration-emerald-600 decoration-1 underline-offset-4 dark:decoration-emerald-400",
  INFERRED:
    "bg-amber-100 hover:bg-amber-200 dark:bg-amber-300/15 dark:hover:bg-amber-300/25 underline decoration-dashed decoration-amber-600 decoration-1 underline-offset-4 dark:decoration-amber-300",
  CONTRADICTED:
    "bg-rose-100 hover:bg-rose-200 dark:bg-rose-400/15 dark:hover:bg-rose-400/25 underline decoration-wavy decoration-rose-600 decoration-1 underline-offset-4 dark:decoration-rose-400",
};
const SWATCH = { VERIFIED: "bg-emerald-400", INFERRED: "bg-amber-300", CONTRADICTED: "bg-rose-400" };
const TIP_WIDTH = 288;

export function Legend() {
  return (
    <ul className="flex flex-wrap text-xs gap-x-5 gap-y-1 text-slate-600 dark:text-slate-300">
      {Object.keys(LABEL).map((k) => (
        <li key={k} className="flex items-center gap-2">
          <span className={`h-2.5 w-5 rounded-sm ${SWATCH[k]}`} aria-hidden="true" />
          {LABEL[k]}
        </li>
      ))}
    </ul>
  );
}

function Sentence({ s, chunk, onCite }) {
  const [tip, setTip] = useState(null);
  const interactive = Boolean(s.citationChunkId && chunk);
  const activate = () => interactive && onCite(s.citationChunkId);

  // The tooltip is position: fixed and clamped to the viewport, so it never creates scrollbars.
  const showAt = (x, y) => {
    const left = Math.max(8, Math.min(x, window.innerWidth - TIP_WIDTH - 8));
    const flip = y > window.innerHeight - 200;
    setTip(flip ? { left, bottom: window.innerHeight - y + 12 } : { left, top: y + 20 });
  };

  return (
    <>
      <span
        role={interactive ? "button" : undefined}
        tabIndex={0}
        onClick={activate}
        onKeyDown={(e) => {
          if (interactive && (e.key === "Enter" || e.key === " ")) {
            e.preventDefault();
            activate();
          }
        }}
        onMouseEnter={(e) => showAt(e.clientX, e.clientY)}
        onMouseLeave={() => setTip(null)}
        onFocus={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          showAt(r.left, r.top);
        }}
        onBlur={() => setTip(null)}
        className={`box-decoration-clone rounded-sm px-1 py-0.5 transition-colors ${MARK[s.status]} ${interactive ? "cursor-pointer" : "cursor-default"}`}
      >
        {s.text}
        {interactive && (
          <sup className="ml-0.5 font-sans text-[10px] font-semibold text-accent dark:text-accent-dark">[{chunk.chunkIndex + 1}]</sup>
        )}
      </span>

      {tip && (
        <span
          role="tooltip"
          style={{ ...tip, width: TIP_WIDTH }}
          className="fixed z-50 block p-3 font-sans text-left rounded-lg shadow-xl pointer-events-none bg-ink text-slate-100 dark:bg-slate-100 dark:text-ink"
        >
          <span className="block text-xs font-semibold">
            {LABEL[s.status]}, {Math.round(s.confidenceScore * 100)}% confidence
          </span>
          <span className="mt-1.5 block text-xs leading-5 opacity-90">{s.reasoning}</span>
          {interactive && (
            <span className="mt-2 block text-[11px] opacity-70">Source: chunk {chunk.chunkIndex + 1}, page {chunk.page}. Click to view it.</span>
          )}
        </span>
      )}
    </>
  );
}

export default function AnswerView({ sentences, chunkById, onCite }) {
  return (
    <div>
      <Legend />
      <p className="mt-4 font-serif text-[17px] leading-9">
        {sentences.map((s, i) => (
          <span key={i}>
            <Sentence s={s} chunk={chunkById.get(s.citationChunkId)} onCite={onCite} />{" "}
          </span>
        ))}
      </p>
    </div>
  );
}