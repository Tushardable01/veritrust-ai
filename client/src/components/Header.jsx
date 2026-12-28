import { FlaskConical, Loader2, Moon, ShieldCheck, Sun } from "lucide-react";

export default function Header({ dark, onToggleTheme, onDemo, busy }) {
  return (
    <header className="flex h-16 items-center gap-4 border-b border-slate-200 bg-white px-4 dark:border-ink-line dark:bg-ink-raised">
      <div className="flex items-center gap-3">
        <span className="grid h-9 w-9 place-items-center rounded-lg bg-accent text-white">
          <ShieldCheck className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="leading-tight">
          <h1 className="font-serif text-lg font-semibold">VeriTrust AI</h1>
          <p className="hidden text-xs text-slate-500 dark:text-ink-muted sm:block">Checks your assumptions before it answers</p>
        </div>
      </div>

      <div className="ml-auto flex items-center gap-2">
        <button
          onClick={onDemo}
          disabled={busy}
          className="inline-flex items-center gap-2 rounded-lg bg-accent px-3.5 py-2 text-sm font-medium text-white transition hover:bg-[#2F3EB8] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <FlaskConical className="h-4 w-4" aria-hidden="true" />}
          <span className="hidden sm:inline">Load Demo &amp; Test Sycophancy</span>
          <span className="sm:hidden">Demo</span>
        </button>
        <button
          onClick={onToggleTheme}
          aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
          className="grid h-9 w-9 place-items-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-ink-line dark:text-slate-300 dark:hover:bg-ink"
        >
          {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
      </div>
    </header>
  );
}
