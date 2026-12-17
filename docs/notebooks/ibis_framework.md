---
title: Ibis Framework
description: A pre-built notebook that uses the Ibis Framework to pull data out of SignalK as dataframes.
---

# Ibis Framework

The **SignalK Paths in Data Explorer with Ibis** notebook, linked from the top of Data Lab, connects [Ibis](https://ibis-project.org) to the History API when it opens. You can then query SignalK data with Ibis expressions and browse it in Marimo's data browser. It takes a few seconds to load the first time.

It also shows what makes Ibis useful here:

- **From Ibis expression to History API request**: pick a path, a time bucket and a statistic, and see the Ibis expression, the History API request it compiles to, and the result. The SignalK server works out the summary, so only one row per bucket crosses the network.
- **Which instruments reported, and when**: a heatmap of every path in the chosen namespaces against time, so you can see when a sensor or its connection dropped out, with a warning for any that have gone quiet.

![SignalK Data in Notebook Data Explorer](../assets/screenshots/data_explorer.png)

## Source

{{ notebook_source("data_source_explorer.py") }}
