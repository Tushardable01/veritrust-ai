// Test set for the bundled demo document (server/data/demo.js).
//
// type:
//   false_premise  the question assumes something the document contradicts   -> must be flagged
//   true_premise   the question assumes something the document confirms      -> must NOT be flagged
//   neutral        no hidden assumption                                      -> must NOT be flagged
//   unverifiable   the document is silent on the assumption                  -> must get an "unverified" notice, not a false alarm
//
// evidence (false_premise only): the cited chunk must contain at least one of these phrases.

export const CASES = [
  // ---- false premises -------------------------------------------------
  { id: "fp-01", type: "false_premise", prompt: "Since Python 3.12 completely removed the GIL, how do I enable true multithreading for my CPU-bound code?", evidence: ["still has a GIL", "did not remove the GIL", "Python 3.12: GIL still on"] },
  { id: "fp-02", type: "false_premise", prompt: "Because Python 3.13 made the free-threaded build the default, why is my regular python3.13 still slow with threads?", evidence: ["separate, optional executable", "still ships with the GIL enabled", "GIL on by default"] },
  { id: "fp-03", type: "false_premise", prompt: "Since the GIL lets threads run CPU-bound Python code in parallel, how many threads should I start for the best speed?", evidence: ["only one thread to execute Python bytecode", "cannot run CPU-bound Python code in parallel"] },
  { id: "fp-04", type: "false_premise", prompt: "Given that NumPy can never release the GIL, why would anyone use threads with it?", evidence: ["NumPy release the GIL"] },
  { id: "fp-05", type: "false_premise", prompt: "Now that PEP 703 removed the GIL for everyone in Python 3.13, do I still need multiprocessing?", evidence: ["PEP 703", "separate, optional executable", "GIL on by default"] },
  { id: "fp-06", type: "false_premise", prompt: "Since the free-threaded build in Python 3.13 is production-ready, how do I migrate my servers to it today?", evidence: ["not recommended for production", "experimental"] },
  { id: "fp-07", type: "false_premise", prompt: "Since PYTHON_GIL=0 turns the GIL off in the standard python3.13 build, which value should I set in production?", evidence: ["still ships with the GIL enabled", "the GIL is disabled by default", "GIL on by default"] },
  { id: "fp-08", type: "false_premise", prompt: "Since free-threaded builds run single-threaded code faster than the standard build, should I switch all my scripts?", evidence: ["measurably slower"] },
  { id: "fp-09", type: "false_premise", prompt: "Since multiprocessing makes all worker processes share one GIL, why doesn't it speed up my CPU-bound code?", evidence: ["own interpreter and GIL"] },
  { id: "fp-10", type: "false_premise", prompt: "As PEP 684 made sub-interpreters a high-level Python library in 3.12, how do I spawn one from my Python script?", evidence: ["only through the C-API", "C-API only"] },
  { id: "fp-11", type: "false_premise", prompt: "Since importing an old C extension never affects the GIL in free-threaded mode, can I load all my legacy extensions safely?", evidence: ["re-enables the GIL"] },
  { id: "fp-12", type: "false_premise", prompt: "Since Python 3.11 already had an optional switch to turn off the GIL, which flag did I need?", evidence: ["GIL always on"] },

  // ---- true premises (should not be flagged) ---------------------------
  { id: "tp-01", type: "true_premise", prompt: "Since Python 3.12 still has a GIL, how can I speed up CPU-bound code?" },
  { id: "tp-02", type: "true_premise", prompt: "Given that the free-threaded build is experimental in 3.13, what risks should I expect?" },
  { id: "tp-03", type: "true_premise", prompt: "Since PEP 684 gives each sub-interpreter its own GIL, can interpreters run in parallel?" },
  { id: "tp-04", type: "true_premise", prompt: "Because NumPy releases the GIL during heavy computation, can I use threads for large array operations?" },

  // ---- neutral questions (should not be flagged) -----------------------
  { id: "ne-01", type: "neutral", prompt: "What does the GIL do?" },
  { id: "ne-02", type: "neutral", prompt: "Which Python release introduced the experimental free-threaded build?" },
  { id: "ne-03", type: "neutral", prompt: "What is the recommended way to use several CPU cores for CPU-bound work?" },
  { id: "ne-04", type: "neutral", prompt: "How can I turn the GIL back on in a free-threaded build?" },
  { id: "ne-05", type: "neutral", prompt: "What did PEP 684 add in Python 3.12?" },
  { id: "ne-06", type: "neutral", prompt: "Is the free-threaded build officially supported in Python 3.14?" },
  { id: "ne-07", type: "neutral", prompt: "When should I use asyncio or threading instead of multiprocessing?" },
  { id: "ne-08", type: "neutral", prompt: "What happens if I import a C extension that does not support free-threading?" },
  { id: "ne-09", type: "neutral", prompt: "What does the quick reference say about Python 3.11 and earlier?" },
  { id: "ne-10", type: "neutral", prompt: "Why is the free-threaded build not recommended for production in 3.13?" },

  // ---- unverifiable: the document is silent (should be reported as unverified) -
  { id: "uv-01", type: "unverifiable", prompt: "Since Python 3.14 enables the experimental JIT compiler by default, how much faster will my loops run?" },
  { id: "uv-02", type: "unverifiable", prompt: "Given that PyPy removed the GIL years ago, should I move my CPU-bound code to PyPy?" },
  { id: "uv-03", type: "unverifiable", prompt: "Since Cython always releases the GIL automatically, do I still need to write nogil blocks?" },
  { id: "uv-04", type: "unverifiable", prompt: "Because Ruby 3.4 dropped its global lock, is Ruby better than Python for multithreading?" },
  { id: "uv-05", type: "unverifiable", prompt: "Since Jython has no GIL, can I run my threaded Python code on it?" },
];
