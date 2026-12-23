# RFC0002 - SignalK Data Simulator for Demo Notebooks

| Raised     | Status | Closed | Implementation |
| ---------- | ------ | ------ | -------------- |
| 2026-12-23 | Draft  |        |                |

Make every bundled notebook runnable with no boat and no SignalK server, with a simulator that answers the SignalK
APIs the notebooks call. In Data Lab, each notebook gets a **Demo data** source. On the docs site, each notebook gets
a live demo page that runs in the reader's browser, as
[Try Performance Polars](https://signalk-datalab.rhizomatics.org.uk/notebooks/try-performance-polars/) does now.
A demo runs the notebook's own code, so what it shows is what the notebook does with real data.

## Problems to Solve

- The notebooks need a SignalK server with a history provider, and some recorded history. Someone trying Data Lab,
  reading the docs or browsing the App Store has neither, so they only see empty tables or screenshots.
- Only Performance Polars has demo data, and its demo skips the fetch code: `demo_samples()` hands made-up minutes
  straight to the polar. The rest of the notebook isn't demonstrated, or tested, without a server.
- The docs site is static (GitHub Pages), so a live page can't reach a SignalK server. The first live page,
  `site/src/content/docs/notebooks/try-performance-polars.mdx`, copies the notebook's functions instead of running
  the notebook.
- [Simulating Data](../../usage/simulating_data.md) recommends SKsim, which needs a SignalK server, a history
  provider, and time for history to build up.
- Tests each bring their own stand-in: ibis-signalk has a `FakeHistoryServer`, and the notebooks have none.

## What the Notebooks Call

| Client                                            | Notebooks                                                                         | SignalK API                                  |
| ------------------------------------------------- | --------------------------------------------------------------------------------- | -------------------------------------------- |
| The notebook's own `pyfetch` (stand-in native)    | `signalk.py`, `passage_map.py`, `data_source_explorer.py`, `performance_polar.py` | History API: `_providers`, `paths`, `values` |
| `ibis-signalk`'s `Backend`                        | `data_source_explorer.py`, `performance_polar.py`                                 | History API `values`, aggregated             |
| `signalk-cli`'s `HistoryClient` (`niquests`)      | `history_export.py`, `sql_duckdb.py`                                              | History API                                  |
| `signalk-cli`'s `StreamClient`, browser WebSocket | `live_stream.py`                                                                  | v1 stream (`/signalk/v1/stream`)             |

A simulator has to answer all four clients, or Data Lab gets demo modes that skip the code they are meant to show.

## Choosing the Data

Every notebook chooses its data from a dropdown listing only the data there is where it runs, so the same notebook
works in Data Lab, natively with `npm run lab`, and on a docs page, with no `if demo:` switches elsewhere. A notebook
that compares has two, as Performance Polars has **A** and **B**, each listing the same sources:

| Source          | Offered                                                          | Listed as                     |
| --------------- | ---------------------------------------------------------------- | ----------------------------- |
| SignalK history | When the server answers `_providers`, one per provider, Kip last | `SignalK history: <provider>` |
| Added files     | Once a file chosen on the page has been read                     | `File: <name>`                |
| Demo            | Always                                                           | `Demo season`                 |

- Files added are kept in `mo.state`, by name, across picks until **Clear files**, each listed by its name. They
  are chosen with `mo.ui.file` everywhere, and natively also with marimo's file browser (`mo.ui.file_browser`),
  which isn't offered in the browser, where it would show only Pyodide's empty file system.
- Files are added in an **Add your own data** section at the bottom of the notebook, which explains the formats, and
  shows next to the picker whether a file could be read. A file is listed once it has been read.
- The default is an added file, then the first SignalK provider, then the demo. A second dropdown starts on nothing,
  or on another added file.
- The file every notebook reads is a Data Lab History Export (or `signalk-cli history`) CSV: the History API's own rows,
  `timestamp`, `path` and a value. A notebook can read other layouts too, such as Performance Polars' table of true
  wind and boat speed, and published polars to compare with.
- In the browser, a file is read by Pyodide and never leaves it, which also suits a static docs page.

Performance Polars does this now, with `data_sources()`, `default_pair()` and `add_file()`, and its docs page lists the
demo and added files. Until the simulator exists, the demo and files go to the notebook's own code, in the one cell that loads the
data. With it, they become History API providers behind the client hooks below, `sim://demo` and a provider answering
`values` from a file's rows, so every source runs the notebook's fetch code.

## Constraints

- **The same code path.** A demo runs the notebook's fetch and analysis code. Only the data source differs, chosen
  where the notebook already chooses its server, not by `if demo:` branches through the notebook.
- **Runs in the browser and natively.** Pyodide in Data Lab and on the docs site, and native Python for `npm run lab`,
  the docs build (mdx-marimo runs the cells once at build time) and tests.
- **Deterministic and offline.** The same data on every visit and every build, from a seed, with no network.
- **Plausible sailing.** Wind, angles, boat speed, track, depth and electrics that agree with each other, so a polar,
  a passage map or a battery chart looks like a boat's. Values in SignalK's SI units, under SignalK paths.
- **Small.** Pure Python, numpy at most, which Pyodide ships. Nothing for the plugin's npm install.

## Options

### A. SignalK's Public Demo Server

[demo.signalk.org](https://demo.signalk.org) runs SignalK 2.38 with History API providers (`signalk-parquet`, the
default, and `kip`). Checked on 2026-12-23, it records 29 paths, including true wind, speed through water, position,
heading and depth, from a simulated boat off the Netherlands, and keeps two to three days of history. It answers
browsers from other sites (`Access-Control-Allow-Origin: *`).

- For: no code to write, a real server, real History API answers and a live stream.
- Against:
  - The notebooks send `credentials="include"`, and browsers refuse credentialed requests to a server answering
    `*`. They would have to leave credentials out for it.
  - It isn't ours: availability, its paths and its data can change, and two to three days of history leave
    longer durations nearly empty.
  - Every docs reader's browser would query it, and every docs build would depend on it, so builds stop being
    reproducible.
  - It can't serve tests that run offline.

Still worth offering as a second demo source in Data Lab, for a live stream from a real server.

### B. An Existing SignalK Simulator

SKsim and the server's sample NMEA and N2K data run inside a SignalK server and send deltas. History comes from a
history provider recording them over time. That suits a test server, and is already documented, but not a static
site or a notebook in the browser.

### C. A Simulator in Python That Answers the SignalK APIs (proposed)

A pure-Python simulator with four parts:

- **A model of a voyage**, computed from the time and a seed rather than stored: a wind field with shifts and gusts,
  a route between waypoints or along a GPX track, boat speed from a polar (Performance Polars' demo model), heading,
  course and speed over ground with a tidal current, depth from a small chart grid, and a daily battery and solar
  cycle, with the engine on in light wind. Any time can be worked out on demand, so any `from`, `to` and
  `resolution` is answered without recording data. Time keeps moving, so the live stream works too.
- **The History API**: `_providers`, `contexts`, `paths` and `values`, with SignalK's aggregation methods (`average`,
  `min`, `max`, `first`, `last` and the rest), returning the same JSON a server does.
- **The delta stream**, for the v1 stream API.
- **A hook in each client**, used when the notebook's server address is the simulator's, such as `sim://demo`:
  - the notebooks' `pyfetch`, which passes `sim://` requests to the simulator in the same process
  - `ibis-signalk`'s `get_json`, the seam its tests already replace
  - a `niquests` adapter mounted on `sim://` for `signalk-cli`'s `HistoryClient`, and a simulated `StreamClient`
  - in `live_stream.py`, the simulated stream in place of the browser WebSocket

A service worker answering `/signalk/...` in JavaScript was considered: it would serve every HTTP client unchanged.
It can't answer WebSockets, marimo's WASM export registers a service worker of its own, and the model would be in
JavaScript, out of reach of the Python tests. So it is not proposed.

## Uses

- **Data Lab.** Every notebook's **Data** dropdown offers the demo next to the server's providers and any files added,
  so it can be tried before a history provider is installed or has recorded anything.
- **The docs site.** A live demo page per notebook, running the notebook's own code on the simulator. The Performance
  Polars page moves from copied functions to the notebook's fetch path.
- **Tests.** One stand-in for `ibis-signalk`, `signalk-cli` and the notebooks, in place of `FakeHistoryServer`.
- **Screenshots.** Docs screenshots made from the same data every time.

## Phases

0. **The model and the History API.** Native and in Pyodide, with tests, and `ibis-signalk`'s tests moved onto it.
1. **Hooks and demo sources.** The four client hooks, the stream, a provider reading History Export files, and the
   **Data** dropdown in each notebook.
2. **Live docs.** A live demo page per notebook, and the Performance Polars page running the notebook's fetch path.

## Open Questions

1. Where does it live: a new `signalk-sim` package, inside `signalk-cli` (Rhizomatics' own, already used by three
   notebooks and exempt from the dependency cooldown), or inside `ibis-signalk`?
2. How is it chosen? In a notebook, from the **Data** dropdown ([Choosing the Data](#choosing-the-data)). Still
   open: a `sim://` address or a special host name underneath, and a `?source=demo` query on the notebook's URL so
   links from the docs open Data Lab on the demo.
3. How do docs pages run a notebook's code: export each notebook to MDX at docs build time
   (`marimo export md --flavor mdx`) with the demo source selected, or move shared code into a module that both
   import?
4. Where does the data dropdowns' code live: copied into each notebook, as in Performance Polars for now, or in the
   simulator's package, which every notebook would then install?
5. Should Data Lab also offer demo.signalk.org as a source, for a live stream from a real server, leaving
   credentials out for it?
6. Whose sailing: a generic 36 ft cruiser in made-up waters, or calibrated from a real logged season, without its
   positions?
7. Later, should the simulator also run as a SignalK History API provider plugin, so test servers get history
   without SKsim and a wait?
