---
tags:
  - faq
  - support
  - help
icon: material/frequently-asked-questions
title: Frequently Asked Questions
description: Answers to common questions
---

# Frequently Asked Questions

## Why is Polars in the browser an older version?

The notebooks run in your browser on [Pyodide](https://pyodide.org), Python compiled to WebAssembly. Pyodide can
only use libraries built for it, and the newest Polars that builds for it is 1.33.1. Desktop Polars has moved on
to 2.x, so the browser notebooks miss newer features and some bug fixes. The notebooks work around the bugs that
affect them, such as a crash passing on string columns, which was fixed in Polars 1.38.

From 1.34, Polars' streaming engine always depends on [Tokio](https://tokio.rs), and Tokio's networking doesn't yet
build for Pyodide. The Polars team stopped building for Pyodide in September 2025
([pola-rs/polars#24630](https://github.com/pola-rs/polars/pull/24630)) and tracks a fix in
[pola-rs/polars#22231](https://github.com/pola-rs/polars/issues/22231). The browser build used here comes from
[xlwings/polars-pyodide](https://github.com/xlwings/polars-pyodide), which stops at 1.33.1 for the same reason.

Tokio support is on its way ([tokio-rs/tokio#8194](https://github.com/tokio-rs/tokio/issues/8194)): some of it is
merged, but networking isn't yet. A newer Polars needs that in a Tokio release, and then Polars building for
Pyodide again. Neither has a date. Pyodide 314 (June 2026) lets packages publish WebAssembly builds straight to PyPI,
so a newer Polars could be installed as soon as one is published.

Until then:

- For heavy queries and joins, use [DuckDB or Ibis](../usage/ibis_and_duckdb.md), which run well in the browser, and
  Polars for lighter reshaping and charts.
- For current Polars, run the notebooks on your own computer with [local execution](../usage/local_execution.md).
