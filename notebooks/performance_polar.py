import marimo

__generated_with = "0.25.2"
app = marimo.App(width="full", app_title="Performance Polars")

with app.setup(hide_code=True):
    import marimo as mo
    import altair as alt
    import numpy as np
    import csv
    import importlib
    import io
    import json
    import math
    import os
    import re
    import sys

    try:
        from pyodide.http import pyfetch
        import js
    except ImportError:
        import asyncio
        import urllib.request

        class _Response:
            def __init__(self, data, status):
                self._data = data
                self.status = status
                self.ok = 200 <= status < 300

            async def string(self):
                return self._data.decode("utf-8")

        # Local stand-in for pyodide's pyfetch. Browser-only options such as
        # credentials="include" are accepted and ignored.
        async def pyfetch(url, **kwargs):
            def _do_request():
                # Local-only stand-in: url is the notebook's own Signal K server
                with urllib.request.urlopen(url) as resp:  # nosec B310
                    return resp.read(), resp.status

            data, status = await asyncio.get_event_loop().run_in_executor(None, _do_request)
            return _Response(data, status)

        class _Location:
            origin = os.environ.get("SIGNALK_URL", "http://localhost:3000")

        class _Js:
            location = _Location()

        js = _Js()

    MS_TO_KNOTS = 1.943844
    # True wind speed bands (knots), as on a published polar
    TWS_BANDS = [6, 8, 10, 12, 14, 16, 20, 25]
    # Boat speed, true wind angle and true wind speed, each with a fallback
    BOAT_SPEED_PATHS = ["navigation.speedThroughWater", "navigation.speedOverGround"]
    WIND_ANGLE_PATHS = ["environment.wind.angleTrueWater", "environment.wind.angleTrueGround"]
    WIND_SPEED_PATHS = ["environment.wind.speedTrue", "environment.wind.speedOverGround"]
    # Column names a CSV of sailing can use, matched ignoring case, spaces and units
    TABLE_COLUMNS = {
        "bsp": ["bsp", "boatspeed", "stw", "speedthroughwater", "sog", "speedoverground"],
        "twa": ["twa", "truewindangle"],
        "tws": ["tws", "truewindspeed"],
    }


@app.cell(hide_code=True)
def _():
    mo.md(r"""
    # Performance Polars

    Build a [polar diagram](https://www.boatpolars.com/learn/what-is-a-polar-diagram) from your own sailing: how fast the boat goes at
    each true wind angle and wind speed, taken from SignalK history with
    [Ibis](https://ibis-project.org), with the server summarising each minute.
    See the best angles to sail upwind and downwind, and download the polar
    for OpenCPN and other routing software.

    Choose what to build it from in **A**: the boat's SignalK history, a
    file added under **Add your own data** at the bottom of the page, or a
    made-up demo season on a 36 ft cruiser. To compare, choose another in
    **B**, such as last season's sailing or the polar the designer published.
    They list only what there is here.

    Cells run automatically as you change the inputs. If any look stale or empty,
    press **Run** (▶) at the bottom right of the page.

    **Limitations**

    - Needs true wind: `environment.wind.angleTrueWater` (or `angleTrueGround`)
    and `environment.wind.speedTrue` (or `speedOverGround`), as calculated by
    the derived-data plugin from apparent wind and boat speed.
    - Boat speed is speed through water if there's a log, otherwise speed over
    ground, which tide skews.
    - Motoring isn't excluded: time under engine shows as fast sailing, so use
    durations that are mostly sailing, or this will flatter the boat.
    - About 21 MB (Ibis, pyarrow, pandas) downloads the first time.

    Find the other notebooks in the [gallery](index.html).
    """)
    return


@app.cell(hide_code=True)
async def _():
    signalk_url = str(js.location.origin)
    try:
        _resp = await pyfetch(
            f"{signalk_url}/signalk/v2/api/history/_providers",
            credentials="include",
        )
        _data = json.loads(await _resp.string())
        signalk_providers = list(_data.keys()) if isinstance(_data, dict) else _data
    except Exception:
        signalk_providers = []

    duration_input = mo.ui.dropdown(
        # The History API only takes time durations (PT...), not days
        options={
            "Last 24 hours": "PT24H",
            "Last 7 days": "PT168H",
            "Last 30 days": "PT720H",
            "Last 90 days": "PT2160H",
        },
        value="Last 30 days",
        label="Duration",
    )
    fetch_btn = mo.ui.run_button(label="Build polar")
    return duration_input, fetch_btn, signalk_providers, signalk_url


@app.cell(hide_code=True)
def _(added_data, signalk_providers):
    _sources = data_sources(signalk_providers, added_data)
    _a, _b = default_pair(_sources, added_data)
    source_input = mo.ui.dropdown(options=_sources, value=_a, label="A")
    compare_input = mo.ui.dropdown(
        options={"Nothing": None} | _sources, value=_b or "Nothing", label="B, dashed"
    )
    return compare_input, source_input


@app.cell(hide_code=True)
def _(compare_input, duration_input, fetch_btn, signalk_url, source_input):
    _kinds = {_s[0] for _s in (source_input.value, compare_input.value) if _s}
    _rows = [mo.hstack([source_input, compare_input], justify="start", gap="1.5rem")]
    if "signalk" in _kinds:
        _rows += [
            mo.hstack(
                [duration_input, mo.md(f"**History API Server** `{signalk_url}`")],
                justify="start",
                gap="1.5rem",
                align="center",
            ),
            fetch_btn,
        ]
    if "demo" in _kinds:
        _rows.append(mo.md(
            "**Demo season**: a few thousand minutes of made-up sailing on a 36 ft "
            "cruiser, in 4 to 26 knots of wind, with the scatter real data has."
        ))
    if "file" in _kinds:
        _rows.append(mo.md("Files are added under **Add your own data**, below."))
    mo.vstack(_rows)
    return


@app.cell(hide_code=True)
async def _(compare_input, source_input):
    ibis_signalk = None
    if "signalk" in {_s[0] for _s in (source_input.value, compare_input.value) if _s}:
        if "pyodide" in sys.modules:
            # In the browser, install the wheel the plugin serves alongside
            # this notebook
            import micropip as _micropip

            _wheels = f"{mo.notebook_location()}/wheels"
            _resp = await pyfetch(f"{_wheels}/index.json")
            _wheel = json.loads(await _resp.string())["ibis-signalk"]
            with mo.status.spinner(title="Installing Ibis…"):
                await _micropip.install(f"{_wheels}/{_wheel}")
        try:
            # importlib so marimo doesn't try to auto-install it from PyPI
            ibis_signalk = importlib.import_module("ibis_signalk")
        except ImportError:
            mo.stop(
                True,
                mo.callout(
                    mo.md("`ibis-signalk` isn't installed here. Run locally with `npm run lab`."),
                    kind="warn",
                ),
            )
    return (ibis_signalk,)


@app.cell(hide_code=True)
def _(
    added_data,
    compare_input,
    duration_input,
    fetch_btn,
    ibis_signalk,
    signalk_url,
    source_input,
):
    chosen = {}
    _fetched = {}
    for _name, _source in (("A", source_input.value), ("B", compare_input.value)):
        if _source is None:
            continue
        _kind, _key = _source
        if _kind == "demo":
            chosen[_name] = {"kind": "samples", "data": demo_samples(), "note": "demo data"}
        elif _kind == "file":
            chosen[_name] = added_data[_key]
        else:
            mo.stop(
                not fetch_btn.value,
                mo.callout(mo.md("Press **Build polar** to load."), kind="info"),
            )
            if _key not in _fetched:
                _con = ibis_signalk.Backend()
                _con.do_connect(signalk_url, provider=_key, default_duration=duration_input.value)
                try:
                    with mo.status.spinner(title=f"Fetching a summary of each minute from {_key}…"):
                        _samples, _used = fetch_samples(_con)
                except LookupError as _e:
                    mo.stop(True, mo.callout(mo.md(str(_e)), kind="warn"))
                except Exception as _e:
                    mo.stop(True, mo.callout(mo.md(f"**Fetch failed**: {_e}"), kind="danger"))
                mo.stop(
                    len(_samples["bsp"]) < 30,
                    mo.callout(
                        mo.md(
                            f"Only {len(_samples['bsp'])} minutes under sail with true wind "
                            f"in {_key} over this duration; try a longer one."
                        ),
                        kind="warn",
                    ),
                )
                _fetched[_key] = {
                    "kind": "samples",
                    "data": _samples,
                    "note": ", ".join(f"`{p}`" for p in _used),
                }
            chosen[_name] = _fetched[_key]
    mo.md("  \n".join(f"**{_n}**: {describe_source(_e)}" for _n, _e in chosen.items()))
    return (chosen,)


@app.cell(hide_code=True)
def _():
    quantile_input = mo.ui.slider(
        0.5, 0.99, step=0.01, value=0.9, label="Boat speed percentile", show_value=True
    )
    min_samples_input = mo.ui.slider(
        1, 30, step=1, value=5, label="Fewest minutes per point", show_value=True
    )
    mo.vstack([
        mo.md(r"""
        ## Polar diagram

        Each line is a true wind speed band. A point is the boat speed reached
        at that true wind angle in that wind, as a high percentile of the
        minutes sailed there, which shows what the boat does when sailed well
        rather than on average. Port and starboard are combined. **A** is drawn
        solid, and **B**, if chosen, dashed in the same colours.

        The sliders change polars built from sailing; a polar file is drawn as
        it is.
        """),
        mo.hstack([quantile_input, min_samples_input], justify="start", gap="2rem"),
    ])
    return min_samples_input, quantile_input


@app.cell(hide_code=True)
def _(chosen, min_samples_input, quantile_input):
    polar = polar_of(chosen["A"], quantile_input.value, min_samples_input.value)
    _compare = polar_of(chosen["B"], quantile_input.value, min_samples_input.value) if "B" in chosen else []
    mo.stop(not polar, mo.callout(mo.md("Not enough minutes in any band yet."), kind="info"))
    _angles = best_angles_table(polar)
    if _compare:
        _angles = mo.ui.tabs({"A": _angles, "B": best_angles_table(_compare)})
    mo.hstack(
        [polar_chart(polar, _compare), _angles],
        justify="start",
        gap="2rem",
        align="start",
    )
    return (polar,)


@app.cell(hide_code=True)
def _(polar):
    mo.vstack([
        mo.md(
            "## Download\n\nPolar **A** as a tab-separated table, true wind angle "
            "down and true wind speed across, in knots: the layout OpenCPN's "
            "weather routing and other routing software read. Gaps are where "
            "there weren't enough minutes."
        ),
        mo.download(
            data=to_pol(polar).encode("utf-8"),
            filename="performance.pol",
            mimetype="text/tab-separated-values",
            label="Download polar (.pol)",
        ),
    ])
    return


@app.cell(hide_code=True)
def _():
    # The files added, by name, kept across picks until cleared
    get_files, set_files = mo.state({})
    return get_files, set_files


@app.cell(hide_code=True)
def _(set_files):
    _files = [".csv", ".tsv", ".txt", ".pol"]
    csv_input = mo.ui.file(
        filetypes=_files,
        multiple=True,
        kind="area",
        label="Sailing data (CSV) or polars (.pol)",
        on_change=lambda picked: set_files(
            lambda files: files | {f.name: f.contents for f in picked}
        ),
    )
    # The kernel's own files: this computer's when run natively, but in the
    # browser only Pyodide's empty file system, so not offered there
    browser_input = None if "pyodide" in sys.modules else mo.ui.file_browser(
        initial_path=os.path.expanduser("~"),
        filetypes=_files,
        selection_mode="file",
        multiple=True,
        label="Or pick files on this computer",
        on_change=lambda picked: set_files(
            lambda files: files | {f.path.name: f.path.read_bytes() for f in picked}
        ),
    )
    clear_btn = mo.ui.button(label="Clear files", on_click=lambda _: set_files({}))
    mo.vstack([
        mo.md(r"""
        ## Add your own data

        Add files to build polars from, or to compare with. Each file you
        choose is kept, listed by its name in **A** and **B** at the top, until
        you press **Clear files**. A file of the same name replaces the one
        there.

        - **A History Export from Data Lab.** In the History Export notebook,
        fetch `navigation.speedThroughWater,environment.wind.*` over a duration
        you were sailing, and press **Download CSV**. Use
        `navigation.speedOverGround` instead if the boat has no log. It's
        summarised a minute at a time, as SignalK history is. CSVs from
        `signalk-cli history` work too.
        - **A table of your own sailing**, from a logger, a spreadsheet or
        another program: columns for true wind speed, true wind angle and boat
        speed, in knots and degrees, named `tws`, `twa` and `bsp`, or `True
        wind speed`, `True wind angle` and `Boat speed`. Each row counts as a
        minute, so a row a minute is best. Angles to port can be negative or
        between 180 and 360 degrees.
        - **A polar**, such as the designer's or a sailmaker's, or one
        downloaded from this notebook: true wind speeds across the first row,
        then a row for each true wind angle with the boat speeds, in knots,
        separated by tabs, semicolons, commas or spaces. This is the layout
        OpenCPN reads, as a `.pol`, or a CSV starting `TWA\TWS`. It's drawn as
        it is.

        In the browser, a file you choose is read there and never uploaded,
        and is kept only until the page is reloaded.
        """),
        csv_input,
        mo.md(
            "<small>A History Export CSV, a CSV of `tws`, `twa` and `bsp`, or a polar: a `.pol`, "
            "or a CSV starting `TWA\\TWS`. Choose several at once if you like.</small>"
        ),
        *([browser_input] if browser_input is not None else []),
        clear_btn,
    ])
    return


@app.cell(hide_code=True)
def _(get_files):
    added_data = {}
    _notes = [add_file(added_data, _name, _data) for _name, _data in get_files().items()]
    mo.vstack(_notes)
    return (added_data,)


@app.cell(hide_code=True)
def _():
    mo.md(r"""
    ---
    ## How it works

    The functions below do the work. Their code is hidden to keep the page
    short; open any cell to read or change it.
    """)
    return


@app.function(hide_code=True)
def fetch_samples(con) -> tuple:
    """Per-minute boat speed, true wind angle and speed, as knots and degrees.

    Two Ibis queries, `navigation` and `environment`, each grouped by minute so
    the server summarises the history. Speeds are averaged, but the angle is
    the first in each minute: averaging angles either side of dead downwind
    (+179 and -179 degrees) would give 0, head to wind. The two are joined on
    the minute in pandas, as the History API can't join.
    """
    def pick(table, candidates):
        columns = set(table.columns)
        return next((p for p in candidates if p.replace(".", "__") in columns), None)

    tables = set(con.list_tables())
    if not {"navigation", "environment"} <= tables:
        raise LookupError("No `navigation` and `environment` history in this duration.")
    nav, env = con.table("navigation"), con.table("environment")
    bsp_path = pick(nav, BOAT_SPEED_PATHS)
    twa_path = pick(env, WIND_ANGLE_PATHS)
    tws_path = pick(env, WIND_SPEED_PATHS)
    missing = [
        name
        for name, path in (("boat speed", bsp_path), ("true wind angle", twa_path), ("true wind speed", tws_path))
        if path is None
    ]
    if missing:
        raise LookupError(
            "No " + " or ".join(missing) + " in this duration. True wind comes from the "
            "derived-data plugin, calculated from apparent wind and boat speed."
        )

    def col(table, path):
        return table[path.replace(".", "__")]

    boat = con.execute(
        nav.group_by(minute=nav.timestamp.truncate("m")).aggregate(bsp=col(nav, bsp_path).mean())
    )
    wind = con.execute(
        env.group_by(minute=env.timestamp.truncate("m")).aggregate(
            twa=col(env, twa_path).first(), tws=col(env, tws_path).mean()
        )
    )
    joined = boat.merge(wind, on="minute").dropna()
    samples = {
        "bsp": joined["bsp"].to_numpy(dtype=float) * MS_TO_KNOTS,
        "twa": np.degrees(np.abs(joined["twa"].to_numpy(dtype=float))),
        "tws": joined["tws"].to_numpy(dtype=float) * MS_TO_KNOTS,
    }
    return under_sail(samples), [bsp_path, twa_path, tws_path]


@app.function(hide_code=True)
def under_sail(samples: dict) -> dict:
    """Drop minutes stopped, or with too little wind to sail."""
    keep = (samples["bsp"] > 0.5) & (samples["tws"] >= 3) & (samples["twa"] <= 180)
    return {k: v[keep] for k, v in samples.items()}


@app.function(hide_code=True)
def demo_samples() -> dict:
    """A made-up season on a ~36 ft cruiser, with real data's scatter.

    Target speed rises with wind towards a hull speed of ~7.5 knots, is
    nothing inside ~32 degrees, peaks on a beam reach and falls off running.
    Each minute gets random wind, a random angle, and noise for waves, helming
    and gusts. Seeded, so the same every time.
    """
    rng = np.random.default_rng(7)
    n = 6000
    tws = rng.gamma(4.0, 3.0, n).clip(4, 26)
    twa = rng.uniform(25, 180, n)
    hull = 7.5
    power = 1 - np.exp(-tws / 8.5)
    upwind = np.clip((twa - 32) / 28, 0, 1) ** 0.6
    shape = upwind * (1 - 0.18 * np.clip((twa - 115) / 65, 0, 1))
    bsp = np.minimum(hull * 1.03, 1.12 * hull * power * shape) + rng.normal(0, 0.35, n)
    return under_sail({"bsp": bsp, "twa": twa, "tws": tws})


@app.function(hide_code=True)
def read_csv(text: str) -> list:
    """Rows of a CSV, comma, semicolon or tab separated."""
    try:
        dialect = csv.Sniffer().sniff(text[:4096], delimiters=",;\t")
    except csv.Error:
        dialect = csv.excel
    return [row for row in csv.reader(io.StringIO(text), dialect) if any(c.strip() for c in row)]


@app.function(hide_code=True)
def number(text: str) -> float | None:
    try:
        value = float(text)
    except ValueError:
        return None
    return value if math.isfinite(value) else None


@app.function(hide_code=True)
def samples_from_csv(text: str) -> tuple:
    """Samples from a CSV, and a note of where they came from.

    Two shapes are read. A Data Lab History Export (or signalk-cli) CSV has a
    row per timestamp and path, in SignalK's units; it is summarised a minute
    at a time as the notebook does. Any other CSV needs a column each for
    true wind speed, true wind angle and boat speed, in knots and degrees.
    """
    rows = read_csv(text)
    if len(rows) < 2:
        raise LookupError("The file has no rows of data.")
    header = [h.strip().lower() for h in rows[0]]
    if {"timestamp", "path"} <= set(header):
        return samples_from_history(header, rows[1:])
    return samples_from_table(header, rows[1:])


@app.function(hide_code=True)
def samples_from_history(header: list, rows: list) -> tuple:
    """Per-minute samples from History API rows: (timestamp, path, value)."""
    value_column = next((c for c in ("value", "avg_value") if c in header), None)
    if value_column is None:
        raise LookupError("A history CSV needs a `value` or `avg_value` column.")
    t, p, v = header.index("timestamp"), header.index("path"), header.index(value_column)
    by_path = {}
    for row in rows:
        if len(row) <= max(t, p, v):
            continue
        value = number(row[v])
        if value is None:
            continue
        # The first 16 characters of an ISO 8601 timestamp are its minute
        by_path.setdefault(row[p], {}).setdefault(row[t][:16], []).append(value)

    def pick(candidates, label):
        path = next((c for c in candidates if c in by_path), None)
        if path is None:
            raise LookupError(
                f"No {label} in the file: export one of " + ", ".join(f"`{c}`" for c in candidates) + "."
            )
        return path

    bsp_path = pick(BOAT_SPEED_PATHS, "boat speed")
    twa_path = pick(WIND_ANGLE_PATHS, "true wind angle")
    tws_path = pick(WIND_SPEED_PATHS, "true wind speed")
    bsp, twa, tws = by_path[bsp_path], by_path[twa_path], by_path[tws_path]
    minutes = sorted(set(bsp) & set(twa) & set(tws))
    if not minutes:
        raise LookupError("Boat speed and true wind never fall in the same minute.")
    samples = {
        # Speeds are averaged over the minute; the angle is its first, as averaging
        # angles either side of dead downwind would give head to wind
        "bsp": np.array([np.mean(bsp[m]) for m in minutes]) * MS_TO_KNOTS,
        "twa": np.degrees(np.abs([twa[m][0] for m in minutes])),
        "tws": np.array([np.mean(tws[m]) for m in minutes]) * MS_TO_KNOTS,
    }
    return under_sail(samples), ", ".join(f"`{c}`" for c in (bsp_path, twa_path, tws_path))


@app.function(hide_code=True)
def samples_from_table(header: list, rows: list) -> tuple:
    """Samples from columns of true wind speed and angle and boat speed."""
    names = ["".join(ch for ch in h if ch.isalnum()) for h in header]
    found = {}
    for key, aliases in TABLE_COLUMNS.items():
        index = next(
            (i for alias in aliases for i, name in enumerate(names) if name.startswith(alias)), None
        )
        if index is None:
            raise LookupError(
                "The CSV needs columns named `tws`, `twa` and `bsp` (true wind speed and angle, and "
                "boat speed, in knots and degrees), or to be a History Export from Data Lab."
            )
        found[key] = index
    values = {key: [] for key in found}
    for row in rows:
        cells = [number(row[i]) if i < len(row) else None for i in found.values()]
        if None in cells:
            continue
        for key, value in zip(found, cells):
            values[key].append(value)
    samples = {key: np.array(v, dtype=float) for key, v in values.items()}
    # Port is negative in SignalK, and 180 to 360 degrees elsewhere
    twa = np.abs(samples["twa"]) % 360
    samples["twa"] = np.where(twa > 180, 360 - twa, twa)
    used = ", ".join(f"`{header[i]}`" for i in found.values())
    return under_sail(samples), used


@app.function(hide_code=True)
def add_file(added: dict, name: str, data: bytes):
    """Read a file into `added`, for the A and B dropdowns, and say how it went.

    A polar table, such as the designer's, is used as it is. Any other file is
    read as sailing data, and its polar built as for SignalK history.
    """
    try:
        text = data.decode("utf-8-sig")
        if is_polar(name, text):
            points = parse_pol(text)
            entry = {"kind": "polar", "data": points, "note": f"the polar **{name}**"}
            summary = f"a polar of {len(points)} points"
        else:
            samples, used = samples_from_csv(text)
            entry = {"kind": "samples", "data": samples, "note": f"**{name}** ({used})"}
            summary = f"{len(samples['bsp']):,} minutes under sail"
    except (LookupError, ValueError) as e:
        return mo.callout(mo.md(f"**Can't read {name}**: {e}"), kind="warn")
    if entry["kind"] == "samples" and len(entry["data"]["bsp"]) < 30:
        return mo.callout(
            mo.md(f"Only {len(entry['data']['bsp'])} minutes under sail with true wind in **{name}**: too few for a polar."),
            kind="warn",
        )
    label = f"File: {name}"
    while label in added:
        label += " (again)"
    added[label] = entry
    return mo.callout(mo.md(f"**{name}**: {summary}, now in **A** and **B** at the top."), kind="success")


@app.function(hide_code=True)
def data_sources(providers: list, added: dict) -> dict:
    """The data there is to use here, for the A and B dropdowns.

    Files added on the page come first, as they were added to be used, then
    the SignalK server's history providers, then the demo season, which is
    always there. SignalK often marks Kip as the default provider, but it
    often holds little history, so Kip goes last of the providers.
    """
    sources = {label: ("file", label) for label in added}
    for provider in sorted(providers, key=lambda p: p.lower().startswith("kip")):
        sources[f"SignalK history: {provider}"] = ("signalk", provider)
    sources["Demo season"] = ("demo", None)
    return sources



@app.function(hide_code=True)
def default_pair(sources: dict, added: dict) -> tuple:
    """The labels A and B start on: A the first source of sailing data; B the
    first polar file added, such as the designer's, else another file added,
    else nothing."""
    def polar_file(label):
        kind, key = sources[label]
        return kind == "file" and added[key]["kind"] == "polar"

    a = next((label for label in sources if not polar_file(label)), next(iter(sources)))
    files = [label for label in sources if sources[label][0] == "file" and label != a]
    b = next((label for label in files if polar_file(label)), files[0] if files else None)
    return a, b



@app.function(hide_code=True)
def describe_source(entry: dict) -> str:
    """A line saying what a chosen source holds."""
    if entry["kind"] == "polar":
        return f"{entry['note']}, {len(entry['data'])} points"
    return f"{len(entry['data']['bsp']):,} minutes under sail, from {entry['note']}"



@app.function(hide_code=True)
def polar_of(entry: dict, quantile: float, min_samples: int) -> list:
    """A chosen source's polar: built from its sailing, or a polar file's own."""
    if entry["kind"] == "polar":
        # Copies, as polar_chart adds each point's place to it
        return [dict(p) for p in entry["data"]]
    return build_polar(entry["data"], quantile=quantile, min_samples=min_samples)



@app.function(hide_code=True)
def is_polar(name: str, text: str) -> bool:
    """Whether a file is a polar table rather than sailing data: a .pol file,
    or one whose first cell names both axes, as `TWA\\TWS` does."""
    if name.lower().endswith(".pol"):
        return True
    first = next((line for line in text.splitlines() if line.strip()), "")
    cell = re.split(r"[\t;, ]", first.strip().lower())[0]
    return "twa" in cell and "tws" in cell



@app.function(hide_code=True)
def parse_pol(text: str) -> list:
    """Points of a polar file: true wind angle down, true wind speed across.

    The layout OpenCPN and this notebook's download use, tab, semicolon,
    comma or space separated, with the speeds in knots. Blank or zero cells
    are gaps.
    """
    lines = [
        line for line in text.splitlines()
        if line.strip() and not line.lstrip().startswith(("#", "!", ";"))
    ]
    if len(lines) < 2:
        raise ValueError("The file has no rows of speeds.")
    separator = next((sep for sep in ("\t", ";", ",") if sep in lines[0]), None)

    def cells(line):
        return [c.strip() for c in (line.split(separator) if separator else line.split())]

    # Whole wind speeds as ints, so 6.0 shares a colour with a built polar's 6
    winds = [number(c) for c in cells(lines[0])[1:]]
    winds = [int(w) if w is not None and w.is_integer() else w for w in winds]
    points = []
    for line in lines[1:]:
        row = cells(line)
        angle = number(row[0])
        if angle is None or not 0 < angle <= 180:
            continue
        for tws, cell in zip(winds, row[1:]):
            bsp = number(cell) if cell else None
            if tws and bsp:
                points.append({
                    "tws": tws,
                    "twa": angle,
                    "bsp": bsp,
                    "vmg": round(bsp * math.cos(math.radians(angle)), 2),
                    "minutes": None,
                })
    if not points:
        raise ValueError(
            "No speeds found. The first row should be the wind speeds and the first "
            "column the angles, as in the polar download."
        )
    return points


@app.function(hide_code=True)
def build_polar(samples: dict, quantile: float = 0.9, min_samples: int = 5, angle_step: int = 10) -> list:
    """Points of the polar: band, angle and boat speed, from the samples.

    Each minute goes to the nearest wind band (halfway to its neighbours) and
    the nearest angle step; a point is the `quantile` of boat speed among at
    least `min_samples` minutes. VMG (velocity made good) is the speed
    straight upwind or downwind at that angle.
    """
    edges = [0] + [(a + b) / 2 for a, b in zip(TWS_BANDS, TWS_BANDS[1:])] + [TWS_BANDS[-1] + 3]
    band_index = np.digitize(samples["tws"], edges) - 1
    angle_bin = np.round(samples["twa"] / angle_step) * angle_step
    points = []
    for i, band in enumerate(TWS_BANDS):
        in_band = band_index == i
        for angle in range(30, 181, angle_step):
            speeds = samples["bsp"][in_band & (angle_bin == angle)]
            if len(speeds) < min_samples:
                continue
            bsp = float(np.quantile(speeds, quantile))
            points.append({
                "tws": band,
                "twa": angle,
                "bsp": round(bsp, 2),
                "vmg": round(bsp * math.cos(math.radians(angle)), 2),
                "minutes": int(len(speeds)),
            })
    return points


@app.function(hide_code=True)
def polar_chart(polar: list, compare: list | None = None):
    """The classic half-circle polar plot, in altair.

    Altair has no polar coordinates, so each point is placed at
    (speed x sin angle, speed x cos angle), with rings and spokes drawn the
    same way. Wind blows from the top. A second polar to `compare` is drawn
    dashed, in the same colours.
    """
    compare = compare or []
    top = max(p["bsp"] for p in polar + compare)
    radius = 2 * math.ceil(top / 2 + 0.25)
    for p in polar + compare:
        a = math.radians(p["twa"])
        p["x"], p["y"] = p["bsp"] * math.sin(a), p["bsp"] * math.cos(a)

    sweep = range(0, 181, 5)
    rings = [
        {"ring": r, "i": i, "x": r * math.sin(math.radians(d)), "y": r * math.cos(math.radians(d))}
        for r in range(2, radius + 1, 2)
        for i, d in enumerate(sweep)
    ]
    spokes = [
        {"spoke": d, "i": i, "x": s * math.sin(math.radians(d)), "y": s * math.cos(math.radians(d))}
        for d in range(0, 181, 30)
        for i, s in enumerate((0, radius))
    ]
    labels = [
        {"text": f"{d}°", "x": (radius + 0.6) * math.sin(math.radians(d)), "y": (radius + 0.6) * math.cos(math.radians(d))}
        for d in range(0, 181, 30)
    ] + [{"text": f"{r} kn", "x": 0.25, "y": r} for r in range(2, radius + 1, 2)]

    size = 520
    x = alt.X("x:Q", scale=alt.Scale(domain=[0, radius + 1]), axis=None)
    y = alt.Y("y:Q", scale=alt.Scale(domain=[-radius - 1, radius + 1]), axis=None)
    grid = alt.Chart(alt.Data(values=rings)).mark_line(color="#ccc", strokeWidth=0.8).encode(
        x=x, y=y, detail="ring:N", order="i:Q"
    ) + alt.Chart(alt.Data(values=spokes)).mark_line(color="#ddd", strokeWidth=0.8).encode(
        x=x, y=y, detail="spoke:N", order="i:Q"
    )
    text = alt.Chart(alt.Data(values=labels)).mark_text(color="#888", fontSize=10, align="left").encode(
        x=x, y=y, text="text:N"
    )
    lines = alt.Chart(alt.Data(values=polar)).mark_line(point=True, interpolate="monotone").encode(
        x=x,
        y=y,
        order="twa:Q",
        color=alt.Color(
            "tws:O", title="True wind (kn)", scale=alt.Scale(scheme="viridis")
        ),
        tooltip=[
            alt.Tooltip("tws:O", title="true wind kn"),
            alt.Tooltip("twa:Q", title="true wind angle °"),
            alt.Tooltip("bsp:Q", title="boat speed kn"),
            alt.Tooltip("vmg:Q", title="VMG kn"),
            alt.Tooltip("minutes:Q"),
        ],
    )
    chart = grid + text + lines
    if compare:
        chart += alt.Chart(alt.Data(values=compare)).mark_line(
            point=alt.OverlayMarkDef(filled=False), strokeDash=[5, 4], interpolate="monotone"
        ).encode(
            x=x,
            y=y,
            order="twa:Q",
            color=alt.Color("tws:O"),
            tooltip=[
                alt.Tooltip("tws:O", title="B: true wind kn"),
                alt.Tooltip("twa:Q", title="B: true wind angle °"),
                alt.Tooltip("bsp:Q", title="B: boat speed kn"),
                alt.Tooltip("vmg:Q", title="B: VMG kn"),
            ],
        )
    return chart.properties(width=size / 2, height=size)


@app.function(hide_code=True)
def best_angles_table(polar: list):
    """Per wind band: the angle and speed with the best VMG up and downwind."""
    rows = []
    # The bands in the polar: a polar file can have its own
    for band in sorted({p["tws"] for p in polar}):
        points = [p for p in polar if p["tws"] == band]
        if not points:
            continue
        up = max((p for p in points if p["twa"] < 90), key=lambda p: p["vmg"], default=None)
        down = min((p for p in points if p["twa"] > 90), key=lambda p: p["vmg"], default=None)
        fastest = max(points, key=lambda p: p["bsp"])
        rows.append({
            "true wind kn": band,
            "upwind angle °": up["twa"] if up else None,
            "upwind VMG kn": up["vmg"] if up else None,
            "downwind angle °": down["twa"] if down else None,
            "downwind VMG kn": -down["vmg"] if down else None,
            "fastest at °": fastest["twa"],
            "top speed kn": fastest["bsp"],
        })
    return mo.vstack([
        mo.md(
            "**Best angles.** VMG is the speed made straight upwind or downwind: "
            "sailing a little lower or higher than the upwind angle, or the "
            "downwind one, costs ground towards a mark dead to windward or leeward."
        ),
        mo.ui.table(rows, selection=None, show_download=False),
    ])


@app.function(hide_code=True)
def to_pol(polar: list) -> str:
    """Tab-separated polar: 'TWA\\TWS' header of wind speeds, a row per angle."""
    bands = [b for b in TWS_BANDS if any(p["tws"] == b for p in polar)]
    angles = sorted({p["twa"] for p in polar})
    speed = {(p["twa"], p["tws"]): p["bsp"] for p in polar}
    lines = ["TWA\\TWS\t" + "\t".join(str(b) for b in bands)]
    for angle in angles:
        cells = [f"{speed[(angle, b)]:.2f}" if (angle, b) in speed else "" for b in bands]
        lines.append(f"{angle}\t" + "\t".join(cells))
    return "\n".join(lines) + "\n"


if __name__ == "__main__":
    app.run()
