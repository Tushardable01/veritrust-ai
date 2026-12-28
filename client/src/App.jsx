import { useEffect, useState } from "react";
import { AlertCircle, X } from "lucide-react";
import Header from "./components/Header.jsx";
import DocumentPanel from "./components/DocumentPanel.jsx";
import VerifierPanel from "./components/VerifierPanel.jsx";
import { api } from "./api.js";

const EMPTY_STATS = { sessions: 0, avgTrust: null, falsePremisesIntercepted: 0 };

export default function App() {
  const [dark, setDark] = useState(() => localStorage.getItem("vt-theme") !== "light");
  const [doc, setDoc] = useState(null);
  const [result, setResult] = useState(null);
  const [stats, setStats] = useState(EMPTY_STATS);
  const [prompt, setPrompt] = useState("");
  const [indexing, setIndexing] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState("");
  const [focus, setFocus] = useState(null);
  const [demoOnly, setDemoOnly] = useState(false);

  useEffect(() => {
    api.getHealth().then((h) => setDemoOnly(Boolean(h?.demoOnly))).catch(() => {});
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.setItem("vt-theme", dark ? "dark" : "light");
  }, [dark]);

  const adoptDocument = (document) => {
    setDoc(document);
    setResult(null);
    setFocus(null);
    setStats(EMPTY_STATS);
    api.getStats(document.id).then(setStats).catch(() => {});
  };

  const indexWith = async (task) => {
    setIndexing(true);
    setError("");
    try {
      const { document } = await task();
      adoptDocument(document);
    } catch (e) {
      setError(e.message);
    } finally {
      setIndexing(false);
    }
  };

  const verify = async (documentId, text) => {
    setVerifying(true);
    setError("");
    setResult(null);
    setFocus(null);
    try {
      const res = await api.verify(documentId, text);
      setResult(res);
      setStats(res.stats);
    } catch (e) {
      setError(e.message);
    } finally {
      setVerifying(false);
    }
  };

  const handleDemo = async () => {
    setIndexing(true);
    setError("");
    let loaded = null;
    try {
      loaded = await api.loadDemo();
      adoptDocument(loaded.document);
      setPrompt(loaded.demoPrompt);
    } catch (e) {
      setError(e.message);
    } finally {
      setIndexing(false);
    }
    if (loaded) await verify(loaded.document.id, loaded.demoPrompt);
  };

  const focusChunk = (chunkId) => setFocus({ chunkId, nonce: Date.now() });

  return (
    <div className="min-h-screen">
      <Header dark={dark} onToggleTheme={() => setDark((d) => !d)} onDemo={handleDemo} busy={indexing || verifying} />

      <main className="mx-auto grid max-w-[1800px] gap-4 p-4 lg:h-[calc(100vh-4rem)] lg:grid-cols-2 lg:grid-rows-1">
        <DocumentPanel
          doc={doc}
          result={result}
          focus={focus}
          indexing={indexing}
          demoOnly={demoOnly}
          onFile={(file) => indexWith(() => api.uploadFile(file))}
          onText={(title, text) => indexWith(() => api.uploadText(title, text))}
        />
        <VerifierPanel
          doc={doc}
          result={result}
          stats={stats}
          prompt={prompt}
          setPrompt={setPrompt}
          verifying={verifying}
          onVerify={() => doc && verify(doc.id, prompt)}
          onCite={focusChunk}
        />
      </main>

      {error && (
        <div role="alert" className="fixed bottom-4 right-4 z-50 flex max-w-md items-start gap-3 rounded-lg border border-rose-300 bg-white p-4 text-sm shadow-lg dark:border-rose-500/40 dark:bg-ink-raised">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" aria-hidden="true" />
          <p className="flex-1 text-slate-700 dark:text-slate-200">{error}</p>
          <button onClick={() => setError("")} aria-label="Dismiss error" className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-100">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
