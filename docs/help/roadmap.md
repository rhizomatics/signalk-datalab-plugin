---
icon: material/road-variant
description: Future plans and ideas for SignalK Data Lab
---

# Roadmap

- Code-less SignalK data integration: browsing, querying and extracting History API data without
  coding, via Marimo's Data Sources UI. See [planning/data_connectivity.md](../../planning/data_connectivity.md)
  for the design sketch.
- Server notebooks: marimo on a server, in a container managed by signalk-container or self-hosted, alongside
  the browser notebooks. See [RFC0001](../developer/rfcs/0001-server_notebooks.md).
- Demo data for every notebook: a SignalK simulator that answers the APIs the notebooks use, offered with the
  server's history and your own files wherever a notebook chooses its data, and a live demo of each notebook on this
  site. See
  [RFC0002](../developer/rfcs/0002-signalk_simulator.md).
- A [ggsql](https://ggsql.org/) notebook

Any future work will follow the
[SignalK product line strategy](https://github.com/rhizomatics/hq/blob/main/strategies/signalk.md) in Rhizomatics HQ.
