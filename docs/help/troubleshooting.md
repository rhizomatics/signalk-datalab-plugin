---
icon: material/wrench-outline
title: Troubleshooting
description: Where to look and what to check when Data Lab has problems, and its known limitations
---

# Troubleshooting

## Known Limitations

Libraries with compiled code (polars, DuckDB, pyarrow, numpy, pandas and others) run in the browser only as special `emscripten` (WebAssembly) builds, which usually trail the desktop releases, sometimes by many months. In September 2026, polars in the browser is 1.33 while desktop is 1.44, and pyarrow is 22 against 25. So the browser can lack newer features, and occasionally has bugs that are long fixed on desktop. Code that works in a desktop notebook may fail in Data Lab, and the reverse. This will ease as more projects publish WebAssembly builds of their own, especially now that [PEP783](https://peps.python.org/pep-0783/) is accepted. Pure Python libraries aren't affected.

The Marimo environment by default runs server-side, so this may be an option in future with this plugin, or packaged as a separate plugin. The main up-side of running server-side is not being constrained by using `pyodide` to run Python in the browser, which means latest versions of `polars`,`duckdb` etc are available and fewer gotchas. On the other hand, it means Python installed onto the SignalK server, and tiny `pi` servers on boats might not like the extra load.
