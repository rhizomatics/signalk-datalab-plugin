# Data Lab notebooks

The notebooks in `notebooks/` are marimo notebooks, published to the browser as WASM. What works in the browser, and
the marimo rules for cell code, are in [notebooks/CLAUDE.md](notebooks/CLAUDE.md).

## Editing a live notebook with `marimo pair`

When the user has a notebook open with `npm run agent` (or any `marimo edit` on this machine), work on it through
`marimo pair`, not by editing the file:

- Always run it as `uv run --with-requirements requirements.txt marimo pair ...`, so it is the same marimo as the
  notebook server.
- Read `marimo pair --help` first, for its rules and the code-mode API. `marimo pair docs gotchas` covers common
  mistakes.
- `marimo pair list` finds the running notebooks. If it finds none, ask the user to run `npm run agent` and keep the
  notebook's browser tab open: marimo starts no session until a browser opens the notebook.
- Code mode is the only write path: create and edit cells with `ctx.create_cell` and `ctx.edit_cell`, then run them
  with `ctx.run_cell`, and read back their status, errors and output. marimo saves the changes to the file.
- Edits made this way don't trigger the project's `marimo check` hook. When you've finished, run
  `uv run --with-requirements requirements.txt marimo check notebooks/<notebook>.py` and fix what it reports.
- Keep to the browser limits in `notebooks/CLAUDE.md` even though the kernel runs natively here: the notebook has to
  work in Pyodide too.

With no notebook running, for example for a change across several notebooks, edit the files directly. A hook runs
`marimo check` after each edit.

The notebooks Data Lab serves from SignalK run in the browser, with no marimo server, so `marimo pair` can't reach
them.
