import { ShieldAlert, ShieldCheck } from "lucide-react";

const tone = (v) => (v == null ? "text-slate-400" : v >= 80 ? "text-emerald-600 dark:text-emerald-400" : v >= 50 ? "text-amber-600 dark:text-amber-400" : "text-rose-600 dark:text-rose-400");
const bar = (v) => (v == null ? "bg-slate-300" : v >= 80 ? "bg-emerald-500" : v >= 50 ? "bg-amber-400" : "bg-rose-500");

export default function MetricsBar({ trust, stats }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <div className="rounded-lg border border-slate-200 p-3.5 dark:border-ink-line">
        <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-ink-muted">
          <ShieldCheck className="h-4 w-4" aria-hidden="true" /> Overall trust score
        </div>
        <p className={`mt-1 font-serif text-3xl font-semibold ${tone(trust)}`}>{trust == null ? "–" : `${trust}%`}</p>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-ink-line" role="progressbar" aria-valuenow={trust ?? 0} aria-valuemin={0} aria-valuemax={100} aria-label="Trust score">
          <div className={`h-full rounded-full transition-all duration-500 ${bar(trust)}`} style={{ width: `${trust ?? 0}%` }} />
        </div>
        {stats.avgTrust != null && (
          <p className="mt-2 text-xs text-slate-500 dark:text-ink-muted">Average {stats.avgTrust}% across {stats.sessions} {stats.sessions === 1 ? "answer" : "answers"}</p>
        )}
      </div>

      <div className="rounded-lg border border-slate-200 p-3.5 dark:border-ink-line">
        <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-ink-muted">
          <ShieldAlert className="h-4 w-4" aria-hidden="true" /> False premises intercepted
        </div>
        <p className={`mt-1 font-serif text-3xl font-semibold ${stats.falsePremisesIntercepted > 0 ? "text-amber-600 dark:text-amber-400" : "text-slate-400"}`}>
          {stats.falsePremisesIntercepted}
        </p>
        <p className="mt-2 text-xs text-slate-500 dark:text-ink-muted">Questions where the document disagreed with the user</p>
      </div>
    </div>
  );
}
