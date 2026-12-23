---
title: Performance Polars
description: A pre-built notebooks that uses Ibis Framework to build Performance Polars diagrams based on SignalK data.
---

The **Performance Polars** notebook builds a polar diagram from your own sailing: boat speed at each true wind angle, for each band of true wind speed, from per-minute summaries the server works out through Ibis. It shows the best angles for VMG upwind and downwind, and downloads the polar as a `.pol` table for OpenCPN's weather routing and other routing software. It needs true wind (`environment.wind.angleTrueWater` and `environment.wind.speedTrue`, as the derived-data plugin calculates them) and boat speed. **Demo data** shows a made-up season on a 36 ft cruiser.

The live demo builds the polar in your browser from the demo data, with no boat or SignalK server needed.

[Live demo](https://signalk-datalab.rhizomatics.org.uk/notebooks/try-performance-polars/)

> [!NOTE]
> Time under engine isn't excluded, so it shows as fast sailing; choose durations that are mostly sailing.

> [!WARNING]
> Histograms aren't shown in the data browser for SignalK tables by default. Column stats (counts, missing values, min/max, averages) work, but the charts that need histograms are left out. To turn them on, install `duckdb` from marimo's package manager panel; it's a sizeable download. Overall figures cover the last hour unless you filter on `timestamp`.

![Example Generated Polar](../assets/screenshots/polar_diagram.png)

## Source

{{ notebook_source("performance_polar.py") }}
