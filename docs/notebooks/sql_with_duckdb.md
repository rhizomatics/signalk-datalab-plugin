---
title: SQL with DuckDb
description: The pre-built notebooks demonstrates using DuckDb to query, browse and present SignalK data.
---

# SQL with DuckDB

The **SQL with DuckDB** notebook fetches history into a `signalk_history` table and queries it with SQL cells running [DuckDB](https://duckdb.org) in the browser. Worked examples cover time bucketing, `PIVOT`, window functions for distance run, and `ASOF JOIN` to line up sensors that report at different rates. It can also query an uploaded CSV or Parquet file.

> [!NOTE]
> DuckDB and the packages marimo loads alongside it are about 28 MB, so the first visit takes a while. The other notebooks don't load DuckDB.

## Source

{{ notebook_source("sql_duckdb.py") }}
