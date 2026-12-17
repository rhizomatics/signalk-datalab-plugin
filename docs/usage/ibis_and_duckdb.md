# Ibis and DuckDB

The `ibis-signalk` backend runs what it can on the SignalK server and computes simple overall figures (counts, sums, min/max, averages) locally with pyarrow. Queries beyond that, notably the histograms marimo's data browser draws and any joins, need a local query engine, which comes from the optional DuckDB extra (`ibis-signalk[duckdb]`).

- `npm run lab` and `packages/ibis-signalk`'s `uv run` include DuckDB (via the `dev` dependency group), so histograms work there.
- The browser notebook installs `ibis-signalk` without DuckDB, to keep loading fast, so histograms aren't shown for users running from SignalK unless they install `duckdb` from marimo's package manager. The backend checks for DuckDB on each query, so that takes effect without reloading.
- Without DuckDB, those queries raise `NotImplementedError` naming the extra. marimo catches these and just leaves the chart out.

See [packages/ibis-signalk/README.md](https://github.com/rhizomatics/signalk-datalab-plugin/blob/main/packages/ibis-signalk/README.md) for how queries are split between the server and local evaluation.
