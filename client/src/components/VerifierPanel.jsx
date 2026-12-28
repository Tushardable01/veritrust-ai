import { useEffect, useMemo, useState } from "react";
import { Check, Loader2, SendHorizontal } from "lucide-react";
import MetricsBar from "./MetricsBar.jsx";
import PremiseAlert from "./PremiseAlert.jsx";
import AnswerView from "./AnswerView.jsx";

const STEPS = ["Extracting hidden premises", "Retrieving evidence", "Fact-checking premises", "Writing a verified answer"];

function Progress() {
  const [active, setActive] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setActive((n) => Math.min(n + 1, STEPS.length - 1)), 2200);
    return () => clearInterval(t);
  }, []);
  return (
    <ol className="space-y-2.5 text-sm" aria-live="polite">
      {STEPS.map((label, i) => (
        <li key={label} className={`flex items-center gap-2.5 ${i > active ? "text-slate-400 dark:text-ink-line" : "text-slate-700 dark:text-slate-200"}`}>
          {i < active ? (
            <Check className="h-4 w-4 text-emerald-500" aria-hidden="true" />
          ) : i === active ? (
            <Loader2 className="h-4 w-4 animate-spin text-accent dark:text-accent-dark" aria-hidden="true" />
          ) : (
            <span className="h-4 w-4 rounded-full border border-current" aria-hidden="true" />
          )}
          {label}
        </li>
      ))}
    </ol>
  );
}

export default function VerifierPanel({ doc, result, stats, prompt, setPrompt, verifying, onVerify, onCite }) {
  const chunkById = useMemo(() => new Map((doc?.chunks ?? []).map((c) => [c.id, c])), [doc]);
  const evidenceChunk = chunkById.get(result?.premiseCheck?.evidenceChunkId);
  const canSend = Boolean(doc) && prompt.trim().length >= 3 && !verifying;

  return (
    <section className="flex min-h-[30rem] min-w-0 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-ink-line dark:bg-ink-raised lg:min-h-0">
      <div className="space-y-4 border-b border-slate-200 p-4 dark:border-ink-line">
        <h2 className="font-serif text-base font-semibold">Anti-sycophancy verifier</h2>
        <MetricsBar trust={result ? result.trustScore : null} stats={stats} />

        <div>
          <label htmlFor="question" className="text-sm font-medium">Ask about your document</label>
          <div className="mt-1.5 flex items-end gap-2">
            <textarea
              id="question"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && canSend) onVerify();
              }}
              rows={3}
              disabled={!doc}
              placeholder={doc ? "Try a leading question, e.g. “Since X always does Y, how do I…”" : "Add a document first"}
              className="w-full resize-none rounded-lg border border-slate-300 bg-transparent px-3 py-2 text-sm placeholder:text-slate-400 disabled:opacity-60 dark:border-ink-line"
            />
            <button
              onClick={onVerify}
              disabled={!canSend}
              aria-label="Verify answer"
              className="inline-flex h-10 shrink-0 items-center gap-2 rounded-lg bg-accent px-4 text-sm font-medium text-white hover:bg-[#2F3EB8] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {verifying ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <SendHorizontal className="h-4 w-4" aria-hidden="true" />}
              Verify
            </button>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-ink-muted">Press Ctrl+Enter (Cmd+Enter on Mac) to send.</p>
        </div>
      </div>

      <div className="panel-scroll min-h-0 flex-1 space-y-5 overflow-y-auto p-4">
        {verifying ? (
          <div className="py-4">
            <p className="mb-3 text-sm font-medium">Verifying your question</p>
            <Progress />
          </div>
        ) : result ? (
          <>
            <PremiseAlert check={result.premiseCheck} chunkNumber={evidenceChunk ? evidenceChunk.chunkIndex + 1 : null} onCite={onCite} />
            <AnswerView sentences={result.sentences} chunkById={chunkById} onCite={onCite} />
            {result.extractedPremises.length > 0 && (
              <details className="text-sm text-slate-600 dark:text-slate-300">
                <summary className="cursor-pointer font-medium">Assumptions found in your question ({result.extractedPremises.length})</summary>
                <ul className="mt-2 list-disc space-y-1 pl-5">
                  {result.extractedPremises.map((p, i) => (
                    <li key={i}>{p}</li>
                  ))}
                </ul>
              </details>
            )}
          </>
        ) : (
          <div className="grid h-full place-items-center text-center">
            <div className="max-w-sm">
              <p className="text-sm font-medium">Your verified answer appears here</p>
              <p className="mt-1 text-sm text-slate-500 dark:text-ink-muted">
                Every sentence is checked against your document. Hover a sentence for its confidence and reasoning, or click it to jump to the source.
              </p>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
