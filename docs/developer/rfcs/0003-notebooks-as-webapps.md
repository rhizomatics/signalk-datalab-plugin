# RFC0003 - Notebooks as Webapps

| Raised     | Status | Closed | Implementation |
| ---------- | ------ | ------ | -------------- |
| 2026-12-23 | Draft  |        |                |

## Motivation

A developer or agent can use the datalab environment, presumed to be the server side one, to create notebooks that can run as (part of) a SignalK webapp.

## Possibilities

- Published notebooks run as WASM so no server-side
- Notebooks can live in a notebook distribution plugin that complements the developer editing environment
- Notebooks can be distributed and reused by other boats, in a fork mode or as regular updated artefacts
- Notebooks can become public web pages, or embeddable in them using `mdx-marimo`
