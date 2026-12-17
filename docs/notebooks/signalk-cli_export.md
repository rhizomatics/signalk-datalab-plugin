---
title: signalk-cli Export
description: The pre-built notebooks that use the signalk-cli tool to pull dataframes out of SignalK data.
---

# signalk-cli Export

The **Analyze and Export with signalk-cli** notebook, linked from the top of Data Lab, fetches history into a polars DataFrame with the [signalk-cli](https://signalk-cli.rhizomatics.org.uk) Python API, and charts how much the boat's position moved in each 15 minutes. You can also download the data as Feather or CSV, in the same format as the `signalk-cli` command line tool. Paths can be glob or regex patterns, e.g. `navigation.*`.

> [!NOTE]
> It installs `signalk-cli` when it opens, which takes a few seconds the first time.

![Quick Analysis Panel](../assets/screenshots/quick_analysis.png)

## Source

{{ notebook_source("history_export.py") }}
