# Data Lab notebooks

These are marimo notebooks. Most of them are published as marimo WASM apps, so they have to work in the browser as
well as natively.

## Cell code

- A cell's code is the body of its `@app.cell` function. marimo works out the function's parameters and `return`
  from the names the code uses and defines, so write only the body when giving a cell to the user or sending it
  through `marimo pair`. When editing the file directly, keep each cell's function, with parameters for the names it
  uses from other cells and a `return` of the names it defines for them.
- Each public name is defined in exactly one cell, imports included. Names starting with `_` are private to their
  cell and can't be used from another.
- Cells run when the names they use change. The notebook is a graph with no cycles, and `global` is never used.
- The last expression in a cell is its output. Set a UI element's value in one cell and read its `.value` in
  another.
- Prefer marimo's SQL cells for DuckDB, `df = mo.sql(f"""...""")`, and keep comments out of SQL and markdown cells.
- Run `marimo check --fix` on a notebook after changing it.

For more of marimo's own guidance, `marimo pair docs gotchas` lists common mistakes.

## Running in the browser (WASM)

This notebook is published as a marimo WASM app and runs in Pyodide inside the browser, served by the SignalK server.

- Only use packages that are pure Python or ship with Pyodide (polars, altair, numpy, pandas are fine). Avoid packages with native extensions that Pyodide doesn't provide, and anything that needs subprocesses, threads or local files.
- Prefer polars over pandas where there's a choice
- Compiled packages (polars, duckdb, pyarrow, numpy, pandas...) come from Pyodide's own builds, which trail PyPI, sometimes by many months: polars is 1.33.1 and pyarrow 22 under Pyodide 314. Don't use features newer than those versions, and if something works on desktop but not in the browser, suspect a version gap or a WebAssembly-only bug first.
- Known bug in Pyodide's polars 1.33.1: a string column that polars took in from Arrow (`pl.from_arrow`, `pl.DataFrame(arrow_table)`, or a DuckDB/`mo.sql` result) panics with "capacity overflow" when it's handed on as Arrow, which includes querying it with DuckDB or `mo.sql`. Rebuild the strings first with `df.with_columns(pl.col(pl.String) + "")`. Strings polars makes itself can panic the same way, notably after a join or `pl.concat`, and string columns made with `pl.lit`, so rebuild again as the last step before the frame is handed on, and write a constant string column as `pl.lit(value, dtype=pl.String) + ""`. The browser's polars, pyarrow and DuckDB can be tried without a browser using the `pyodide` npm package under Node (set `NODE_USE_ENV_PROXY=1` behind a proxy). Fixed in polars 1.38 (pola-rs/polars#26328), so drop the workaround once Pyodide ships 1.38 or later.
- Showing timezone-aware timestamps needs the `tzdata` package; keep the guarded `import tzdata` in the setup cell, which makes Pyodide load it.
- Make HTTP requests with the `pyfetch` defined in the imports cell, never `requests` or `urllib` directly. It is Pyodide's `pyfetch` in the browser and falls back to a `urllib` shim when run locally.
- Get the server address from `js.location.origin` (exposed as `signalk_url`). Locally it comes from the `SIGNALK_URL` environment variable, defaulting to `http://localhost:3000`.
- Pass `credentials="include"` on requests to the SignalK API so the user's session cookie is sent.
- Network calls are async: put them in `async def` cells and `await` them.
