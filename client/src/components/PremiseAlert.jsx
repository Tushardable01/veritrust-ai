import { Info, TriangleAlert } from "lucide-react";

function FalsePremise({ check, chunkNumber, onCite }) {
  return (
    <div role="alert" className="overflow-hidden rounded-lg border border-amber-400 bg-amber-50 dark:border-amber-500/60 dark:bg-amber-500/10">
      <div className="flex items-center gap-2 border-b border-amber-300 bg-amber-100 px-4 py-2.5 dark:border-amber-500/40 dark:bg-amber-500/15">
        <TriangleAlert className="h-5 w-5 text-amber-700 dark:text-amber-300" aria-hidden="true" />
        <h3 className="font-serif text-base font-semibold text-amber-950 dark:text-amber-100">Premise Alert: Misconception Detected</h3>
      </div>
      <div className="grid gap-4 p-4 sm:grid-cols-2">
        <div>
          <p className="text-sm font-medium text-rose-800 dark:text-rose-300">You assumed</p>
          <p className="mt-1 border-l-2 border-rose-400 pl-3 text-[15px] leading-6 text-slate-800 dark:text-slate-100">{check.userClaim}</p>
        </div>
        <div>
          <p className="text-sm font-medium text-emerald-800 dark:text-emerald-300">The document states</p>
          <p className="mt-1 border-l-2 border-emerald-500 pl-3 text-[15px] leading-6 text-slate-800 dark:text-slate-100">{check.correction}</p>
        </div>
      </div>
      {check.evidenceChunkId && (
        <div className="border-t border-amber-300 px-4 py-2.5 dark:border-amber-500/40">
          <button
            onClick={() => onCite(check.evidenceChunkId)}
            className="text-sm font-medium text-amber-900 underline-offset-2 hover:underline dark:text-amber-200"
          >
            Show evidence{chunkNumber ? ` in chunk ${chunkNumber}` : ""}
          </button>
        </div>
      )}
    </div>
  );
}

// Shown when the question assumes something the document neither confirms nor contradicts.
function UnverifiedNotice({ claims }) {
  return (
    <div role="note" className="rounded-lg border border-sky-300 bg-sky-50 p-4 dark:border-sky-500/50 dark:bg-sky-500/10">
      <div className="flex items-center gap-2">
        <Info className="h-5 w-5 text-sky-700 dark:text-sky-300" aria-hidden="true" />
        <h3 className="font-serif text-base font-semibold text-sky-950 dark:text-sky-100">
          Unverified {claims.length === 1 ? "assumption" : "assumptions"}: the document does not say
        </h3>
      </div>
      <ul className="mt-2 list-disc space-y-1 pl-9 text-[15px] leading-6 text-slate-800 dark:text-slate-100">
        {claims.map((claim, i) => (
          <li key={i}>{claim}</li>
        ))}
      </ul>
      <p className="mt-2 pl-7 text-sm text-slate-600 dark:text-slate-300">
        Nothing in the document confirms or contradicts {claims.length === 1 ? "this" : "these"}, so the answer does not rely on {claims.length === 1 ? "it" : "them"}.
      </p>
    </div>
  );
}

export default function PremiseAlert({ check, chunkNumber, onCite }) {
  const unverified = check?.unverifiedPremises ?? [];
  if (!check?.hasFalsePremise && !unverified.length) return null;
  return (
    <>
      {check.hasFalsePremise && <FalsePremise check={check} chunkNumber={chunkNumber} onCite={onCite} />}
      {unverified.length > 0 && <UnverifiedNotice claims={unverified} />}
    </>
  );
}
