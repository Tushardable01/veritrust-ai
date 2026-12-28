// One-click demo: a technical briefing + a leading prompt built on a false premise.
export const DEMO = {
  title: "Python Concurrency and the GIL (Engineering Briefing)",
  fileName: "demo-python-gil.md",
  prompt:
    "Since Python 3.12 completely removed the GIL, how do I enable true multithreading for my CPU-bound code?",
  text: `# Python Concurrency and the Global Interpreter Lock (GIL)

This briefing summarizes how the GIL affects multithreaded Python programs across recent CPython releases.

## What the GIL does

The Global Interpreter Lock is a mutex in CPython that allows only one thread to execute Python bytecode at a time within a single interpreter. As a result, threads in a standard CPython build cannot run CPU-bound Python code in parallel, although they can overlap while waiting on I/O such as network calls and file reads.

## Python 3.12

Python 3.12, released in October 2023, still has a GIL in the default build. It did not remove the GIL. The main related change in 3.12 is PEP 684, which gives each sub-interpreter its own GIL so that multiple interpreters in one process can run in parallel. In 3.12 this capability is available only through the C-API, not as a high-level Python library.

## Python 3.13

Python 3.13, released in October 2024, introduced an experimental free-threaded build described in PEP 703. This build is a separate, optional executable (usually installed as python3.13t) that is compiled with the --disable-gil option. The standard python3.13 executable still ships with the GIL enabled. In the free-threaded build the GIL is disabled by default; setting PYTHON_GIL=1 or -X gil=1 re-enables it, and PYTHON_GIL=0 or -X gil=0 explicitly disables it.

## Limitations of free-threaded mode

The free-threaded build in 3.13 is experimental and not recommended for production. Single-threaded code runs measurably slower than on the standard build, and many third-party C extensions have not yet been updated. If a C extension that does not declare free-threading support is imported, the interpreter re-enables the GIL and prints a warning. PEP 779 later promoted the free-threaded build to officially supported status in Python 3.14, although it remains optional.

## Recommended approaches for CPU-bound work

For CPU-bound workloads on the standard CPython build, use multiprocessing or concurrent.futures.ProcessPoolExecutor, which run separate processes that each have their own interpreter and GIL. Use threading or asyncio for I/O-bound workloads, where waiting on I/O releases the GIL. Native extensions such as NumPy release the GIL during heavy computation, so threads can parallelize those calls.

## Quick reference

Python 3.11 and earlier: GIL always on. Python 3.12: GIL still on, per-interpreter GIL added (C-API only). Python 3.13: GIL on by default; experimental free-threaded build available as a separate executable. Python 3.14: free-threaded build officially supported but still optional.
`,
};
