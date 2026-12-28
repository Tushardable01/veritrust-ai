import { useEffect, useMemo, useRef, useState } from "react";
import { FileText, Loader2, ClipboardPaste, UploadCloud } from "lucide-react";

const DOT = { VERIFIED: "bg-emerald-500", INFERRED: "bg-amber-400", CONTRADICTED: "bg-rose-500" };
const DOT_LABEL = { VERIFIED: "cited as verified", INFERRED: "cited as inferred", CONTRADICTED: "cited as contradicting" };
const RANK = { INFERRED: 1, VERIFIED: 2, CONTRADICTED: 3 };

export default function DocumentPanel({ doc, result, focus, indexing, demoOnly, onFile, onText }) {
  const [mode, setMode] = useState("upload");
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [dragging, setDragging] = useState(false);
  const refs = useRef({});
  const fileInput = useRef(null);

  const retrieved = useMemo(
    () => new Map((result?.retrievedChunks ?? []).map((c) => [c.chunkId, c.score])),
    [result]
  );

  const cited = useMemo(() => {
    const map = new Map();
    for (const s of result?.sentences ?? []) {
      if (!s.citationChunkId) continue;
      const prev = map.get(s.citationChunkId);
      if (!prev || RANK[s.status] > RANK[prev]) map.set(s.citationChunkId, s.status);
    }
    return map;
  }, [result]);

  useEffect(() => {
    if (!focus) return;
    const el = refs.current[focus.chunkId];
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    el.classList.remove("chunk-flash");
    void el.offsetWidth; // restart the animation on repeat clicks
    el.classList.add("chunk-flash");
  }, [focus]);

  const submitFile = (file) => {
    if (file) onFile(file);
    if (fileInput.current) fileInput.current.value = "";
  };

  return (
    <section className="flex min-h-[30rem] min-w-0 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-ink-line dark:bg-ink-raised lg:min-h-0">
      <div className="border-b border-slate-200 p-4 dark:border-ink-line">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-serif text-base font-semibold">Document knowledge base</h2>
          <div role="tablist" aria-label="Add a document" className={`${demoOnly ? "hidden" : "flex"} rounded-lg border border-slate-200 p-0.5 text-xs dark:border-ink-line`}>
            {[
              ["upload", "Upload", UploadCloud],
              ["paste", "Paste text", ClipboardPaste],
            ].map(([id, label, Icon]) => (
              <button
                key={id}
                role="tab"
                aria-selected={mode === id}
                onClick={() => setMode(id)}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 font-medium transition ${
                  mode === id ? "bg-accent text-white" : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-ink"
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                {label}
              </button>
            ))}
          </div>
        </div>

        {demoOnly ? (
          <p className="mt-3 rounded-lg border border-slate-200 p-3 text-sm text-slate-600 dark:border-ink-line dark:text-slate-300">
            This public demo uses a built-in example document, and uploads are switched off to protect the shared API quota. To try your own files, run VeriTrust locally.
          </p>
        ) : mode === "upload" ? (
          <div
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => { e.preventDefault(); setDragging(false); submitFile(e.dataTransfer.files?.[0]); }}
            className={`mt-3 flex flex-col items-center gap-1 rounded-lg border border-dashed px-4 py-5 text-center text-sm transition ${
              dragging ? "border-accent bg-accent-soft dark:bg-accent/10" : "border-slate-300 dark:border-ink-line"
            }`}
          >
            <input ref={fileInput} type="file" accept=".txt,.md,.markdown,.pdf" className="sr-only" id="file-input" onChange={(e) => submitFile(e.target.files?.[0])} />
            {indexing ? (
              <p className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Splitting and embedding your document
              </p>
            ) : (
              <>
                <p className="text-slate-600 dark:text-slate-300">Drop a .txt, .md or .pdf file here, or</p>
                <label htmlFor="file-input" className="cursor-pointer font-medium text-accent underline-offset-2 hover:underline dark:text-accent-dark">
                  choose a file
                </label>
              </>
            )}
          </div>
        ) : (
          <form
            className="mt-3 space-y-2"
            onSubmit={(e) => {
              e.preventDefault();
              onText(title.trim(), text);
            }}
          >
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Title (optional)"
              className="w-full rounded-lg border border-slate-300 bg-transparent px-3 py-2 text-sm placeholder:text-slate-400 dark:border-ink-line"
            />
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={5}
              placeholder="Paste the text you want to question…"
              className="w-full resize-y rounded-lg border border-slate-300 bg-transparent px-3 py-2 text-sm placeholder:text-slate-400 dark:border-ink-line"
            />
            <button
              type="submit"
              disabled={indexing || text.trim().length < 20}
              className="inline-flex items-center gap-2 rounded-lg bg-accent px-3.5 py-2 text-sm font-medium text-white hover:bg-[#2F3EB8] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {indexing && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              Index this text
            </button>
          </form>
        )}
      </div>

      <div className="panel-scroll min-h-0 flex-1 overflow-y-auto p-4">
        {!doc ? (
          <div className="grid h-full place-items-center text-center">
            <div className="max-w-xs">
              <FileText className="mx-auto h-8 w-8 text-slate-300 dark:text-ink-line" aria-hidden="true" />
              <p className="mt-3 text-sm font-medium">No document yet</p>
              <p className="mt-1 text-sm text-slate-500 dark:text-ink-muted">{demoOnly ? "Use “Load Demo” to try the built-in example." : "Add a file or paste text, or use “Load Demo” to try a ready-made example."}</p>
            </div>
          </div>
        ) : (
          <>
            <div className="mb-3">
              <p className="font-serif text-lg font-semibold leading-snug">{doc.title}</p>
              <p className="text-xs text-slate-500 dark:text-ink-muted">{doc.chunkCount} chunks from {doc.fileName}</p>
            </div>
            <div className="space-y-3">
              {doc.chunks.map((c) => {
                const active = focus?.chunkId === c.id;
                const status = cited.get(c.id);
                return (
                  <article
                    key={c.id}
                    ref={(el) => { refs.current[c.id] = el; }}
                    className={`rounded-lg border p-3.5 transition-colors ${
                      active
                        ? "border-accent bg-accent-soft dark:border-accent-dark dark:bg-accent/15"
                        : "border-slate-200 bg-slate-50 dark:border-ink-line dark:bg-ink"
                    }`}
                  >
                    <header className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-ink-muted">
                      <span className="rounded bg-slate-200 px-1.5 py-0.5 font-semibold text-slate-700 dark:bg-ink-line dark:text-slate-200">Chunk {c.chunkIndex + 1}</span>
                      <span>Page {c.page}</span>
                      <span>Paragraph {c.paragraph}</span>
                      {retrieved.has(c.id) && (
                        <span className="rounded bg-accent-soft px-1.5 py-0.5 font-medium text-accent dark:bg-accent/20 dark:text-accent-dark">
                          Retrieved, {Math.round(retrieved.get(c.id) * 100)}% match
                        </span>
                      )}
                      {status && (
                        <span className="ml-auto inline-flex items-center gap-1.5">
                          <span className={`h-2 w-2 rounded-full ${DOT[status]}`} aria-hidden="true" />
                          {DOT_LABEL[status]}
                        </span>
                      )}
                    </header>
                    <p className="whitespace-pre-wrap font-serif text-[15px] leading-7">{c.content}</p>
                  </article>
                );
              })}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
