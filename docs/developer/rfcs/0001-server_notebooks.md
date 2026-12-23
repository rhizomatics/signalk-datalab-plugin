# RFC0001 - Server Notebooks

| Raised     | Status | Closed | Implementation |
| ---------- | ------ | ------ | -------------- |
| 2026-12-17 | Draft  |        |                |

Offer a choice between Data Lab's browser notebooks and marimo running on a server. Browser notebooks are the
current marimo in WebAssembly (WASM), on Pyodide. A server notebook is less constrained and better suited to
real analysis work. The browser notebooks stay the default, and the plugin stays as light on small servers as it
is now.

## Problems to Solve

The WASM notebooks fit nano servers: the server only serves static files, and Python runs in the browser. They also
come with limits that get in the way of real work:

- Only packages Pyodide builds or pure-Python wheels can be installed, and some are behind upstream (Pyodide's
  polars 1.33 needs workarounds in `history_export.py`)
- Every browser downloads Python and the packages on its first visit, about 28 MB for DuckDB alone
- A running cell can only be interrupted on a cross-origin isolated (`https` or `localhost`) page
- Notebooks are exported to HTML at build time, so users can't add or keep their own notebooks on the boat
- A tablet's or phone's memory and CPU limit how much data a notebook can handle
- A coding agent can only reach a browser notebook through marimo's External agents feature, which marimo 0.26
  deprecated in favour of `marimo pair`. `marimo pair` needs a marimo server, so it can't reach a browser notebook

### marimo's Direction

marimo's recent work splits by where Python runs. Agents and editing go to notebooks on a server: `marimo pair`, and
the host protocol that the editor, the CLI and paired agents share since 0.26. Python in the browser goes to
publishing: [mdx-marimo](https://github.com/marimo-team/mdx-marimo), quarto-marimo and jupyter-book-marimo put
reactive cells into other sites' pages, and marimo has announced a static export that needs no Python at all. Its
announcement describes the WASM HTML export, which Data Lab ships, as a way to share a single notebook.

Data Lab's browser mode is the in-browser editor (`marimo export html-wasm --mode edit`), which sits between the two.
marimo still maintains it (0.26 fixed saving and start-up recovery), but new editing and agent features are going
to server notebooks. Server mode is where those features will be available; browser mode stays the default, for
running notebooks and for light work in them.

## Constraints

- **No heavier npm install.** Installing npm packages on a Pi-class server is slow and uses a lot of memory.
  `dependencies` stay `compression` and `express`. Python and its packages are never installed through npm.
- **No runtime cost when it's off.** A server that uses only the browser notebooks runs exactly what it runs today.
- **armv7 stays supported.** CI runs with `enable-armv7: true`, and the App Store lists the plugin as supported on
  armv7 (Cerbo GX and others). The browser notebooks are what make that true.
- **Notebooks run in both modes.** The bundled notebooks already branch on `"pyodide" in sys.modules` (local
  `pyfetch` stand-in, `micropip` installs, browser WebSocket in `live_stream.py`), because `npm run lab` runs them
  natively. Server mode builds on this, so there is one set of notebooks, not two.

## Direction: Three Modes

| Mode                  | Where Python runs                                                                       | Offered when                                            |
| --------------------- | --------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| **Browser** (default) | The browser, in WASM                                                                    | Always, on every platform                               |
| **Container**         | A container managed by [signalk-container](https://github.com/dirkwa/signalk-container) | signalk-container is installed and the host isn't armv7 |
| **Self-hosted**       | A marimo server the user runs elsewhere                                                 | A URL is configured                                     |

The gallery shows each notebook's browser link as now, plus an "open on server" link when a server is reachable.

### Why signalk-container, Not a Spawned Process

The first option considered was for the plugin to spawn `uvx marimo edit --headless` itself. signalk-container does
that job better:

| Concern                         | Plugin spawns `uvx`                                | signalk-container                                                   |
| ------------------------------- | -------------------------------------------------- | ------------------------------------------------------------------- |
| Python on the host              | Needs `uv` on the PATH, and installs into the host | None, everything is in the image                                    |
| Python packages                 | Resolved on the boat, which is slow and can fail   | Built into the image by CI                                          |
| Isolation                       | Notebook code runs as the SignalK user             | Sandboxed, with CPU, memory and process limits the admin can change |
| Lifecycle, crash restarts, logs | Written in this plugin                             | Provided (`ensureRunning`, crash-loop notifications, log streaming) |
| Image updates                   | Written in this plugin                             | Provided (update detection and routes)                              |

The memory limit matters most on small servers: a runaway notebook can't take the SignalK server down with it.

The npm cost stays with the user who opts in. signalk-container brings `dockerode` and is installed as a separate
plugin. This plugin gains at most
[signalk-container-helper](https://github.com/hoeken/signalk-container-helper), which has no dependencies and is
about 0.5 MB unpacked. Without it, the plugin can call the manager's API directly.

signalk-container is **not** listed in `signalk.requires`, which would make it mandatory for the browser mode as
well. The plugin detects it at runtime, the way the helper's `whenReady()` reports either outcome.

The helper's `managedModeSchema()` and `resolveEndpoint()` cover the case of a service that is either run in a
managed container or self-hosted elsewhere. That gives the container and self-hosted modes one config section.

### armv7

Container mode is left out of the config schema when `process.arch === "arm"`, and the plugin's description says
why. Venus OS on a Cerbo GX has no container runtime in any case. The image is built for `linux/amd64` and
`linux/arm64` only, the platforms polars and DuckDB publish wheels for. `enable-armv7: true` stays in CI, because
the browser mode is the plugin's armv7 support.

### Local Notebooks Directory

Follows the `templatesDir` pattern in signalk-einklabel-plugin:

- A `notebooksDir` setting. Empty means `~/.signalk/datalab/notebooks`. A relative path resolves under
  `~/.signalk`, and an absolute path is used as given.
- The bundled `notebooks/` are the fallback. A file of the same name in `notebooksDir` overrides the bundled one,
  so users keep their own changes across plugin updates and get updated copies of the rest.
- In container mode the directory is mounted with the helper's `resolveMount()`, not as a plain host path. When
  SignalK itself runs in a container, the path it sees isn't the host path.

Browser mode can't use the local directory: its notebooks are exported to HTML at build time with `uv` and marimo,
which a server running only browser notebooks doesn't have. The local directory is a server-mode feature.

### The Data Lab Image

A Data Lab image is published to GHCR by a release workflow, for `linux/amd64` and `linux/arm64`. It holds:

- marimo
- polars, DuckDB and pyarrow
- geopandas, shapely and pyproj
- Ibis, and the `ibis-signalk` wheel built from `packages/ibis-signalk`
- `signalk-cli`

It runs `marimo edit` on the mounted notebooks directory, with a token, headless, on a port given through
`signalkAccessiblePorts`. Its version follows the plugin's, so the image and the plugin's notebooks are released
together. The size is not yet measured; expect several hundred MB.

### Reaching the Server

`signalkAccessiblePorts` binds the container's port to the host loopback only, so browsers can't reach marimo
directly. The plugin proxies it under `/plugins/signalk-datalab-plugin/server/`:

- HTTP, and the websocket upgrade on marimo's `/ws`, with `node:http` and no new dependency (about 100 lines)
- Registered as an **admin-only** route, never through `router.access("readonly")`. A server notebook can run any
  Python, so it is a remote shell. The container limits damage to the host, but not what the kernel can do with
  its SignalK access.
- The proxy adds marimo's token, so users only log in to SignalK

### Pairing an Agent

A server notebook can be paired with a coding agent, which a browser notebook can no longer count on (see Problems
to Solve). An admin's Claude Code, Codex or OpenCode, on their own machine, runs
`marimo pair execute --url <proxy URL> --token <token>` to read, change and run the notebook's cells. This works
only through `marimo edit`, which is admin-only here.

- **The proxy** forwards marimo's host API, under `/api/marimo/v1` and including its streamed responses, as well
  as the page and `/ws`. `pair` resolves the API under the base URL, so marimo is started with `--base-url` set to
  the proxy's path.
- **The token.** `pair` has no SignalK login. It needs marimo's own token, the one the proxy adds for browsers. The
  plugin can show it to admins, for example on its admin-only config page, or admins pair through an SSH tunnel to
  the host's loopback port instead.
- **Run mode.** Since marimo 0.26.1 the host API refuses notebooks served with `marimo run`, so a crew app run that
  way can't be paired or have its hidden cell source read through that API.
- marimo's built-in assistant has _Read only_, _Suggest edits_ and _Full access_ modes since 0.26. It needs an API
  key for a model provider, which belongs to the admin, not the image.

### SignalK Access From the Kernel

In browser mode, notebooks call SignalK from the browser and use the user's login (`credentials="include"`).
In server mode the Python kernel calls SignalK itself, so it needs:

- **A base URL** that reaches SignalK from inside the container. The notebooks' local stand-in already reads
  `SIGNALK_URL` (`data_source_explorer.py`, `passage_map.py`, `performance_polar.py`). The container is started with
  it set.
- **A token.** The local `pyfetch` stand-in sends no credentials today. It, and `signalk-cli`'s client, need to
  send `SIGNALK_TOKEN` when it is set.

The proposed way to get the token: on first start in container mode, the plugin raises a SignalK device access
request for **read-only** permission. An admin approves it under Security, Access Requests. The plugin keeps the
token in its data directory and passes it to the container as `SIGNALK_TOKEN`. That's SignalK's standard flow
for devices, and nobody has to paste a token into config.

### Alternative: marimohub

[marimohub](https://github.com/marimo-team/marimohub) is marimo's self-hostable notebook platform (Apache-2.0,
v0.7.8 in December 2026, released several times a week). Instead of a Data Lab image running plain `marimo edit`,
the container mode could run marimohub, with a Data Lab sandbox image for its kernels. By its docs, it already does
much of what this RFC plans to build, and adds authoring features:

| This RFC plans                                           | marimohub has                                                                                 |
| -------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `notebooksDir`, with forks hiding the bundled originals  | Projects, notebook versions and snapshots, in an object store that can be the filesystem      |
| `edit` for admins, `run` for crew (Maintainer Decisions) | Roles per project: `editor` and up edit, `app-user` can only use apps                         |
| Memory limits from signalk-container                     | A `docker` or `podman` compute backend, a container per kernel, with CPU and memory profiles  |
| Admin-only proxy that adds marimo's token                | `proxy-header` auth, trusting identity headers from a proxy, which the plugin's proxy can set |
| Browser mode stays separate                              | Optional browser compute: the editor runs Python on the user's device in Pyodide              |

Other features come with it: idle sessions are stopped, apps get their own app links, and VS Code or OpenCode can
attach to an editing sandbox.

Against it:

- **Built for clusters and clouds.** Its deployment guides are Helm, Kubernetes and the clouds. The hub publishes
  `linux-x64` and `linux-arm64` server binaries, but its memory use beside SignalK on a Pi is unknown, and a
  container per kernel adds to it.
- **The Docker backend needs the Docker socket.** The hub starts kernel containers itself, so it needs access to
  the Docker or Podman API. That is more than signalk-container gives a managed container today. The `local`
  backend, kernels as subprocesses in the hub's own container, avoids that, but its docs call it local development.
- **Browser compute wants its own domain.** Its docs ask for a domain isolated from the hub's login cookies, set up
  with wildcard DNS. A boat network with one server and no domain doesn't have that, so browser mode would stay
  this plugin's own WASM export.
- **Identity is email-based.** `proxy-header` checks allowed email domains, and SignalK users have user names, not
  email addresses.
- **It is young.** It is pre-1.0 and changes weekly, so the plugin would follow a moving target.

If it fits, phase 1 builds the Data Lab sandbox image instead of a whole marimo server image, and phase 2 manages
marimohub instead of marimo. The proxy stays, setting identity headers instead of adding a token. The plugin keeps
less of its own code (the notebooks directory, overrides and roles) in exchange for running a bigger service.

## Phases

0. **No container yet.** Add the `notebooksDir` setting, the self-hosted URL with the gallery's "open on server"
   links, and `SIGNALK_TOKEN` support in the notebooks. This is useful on its own to anyone already running
   marimo, and changes nothing for browser-only users.
1. **The image.** Dockerfile, multi-arch build and GHCR publishing from the release workflow. Measure its size and
   memory use on a Pi 4 or 5.
2. **Container mode.** signalk-container detection, `ManagedContainer` setup, the proxy, the access request, and
   config schema without the container mode on armv7.

## Open Questions

### Solve in Preview Env

1. Can a plugin raise a device access request and receive the token, or does SignalK only offer that flow to
   clients outside the server? If not, the admin pastes a token generated in the admin UI.
2. Does the image's memory use fit alongside SignalK and a history provider on a 2 GB Pi? This decides the default
   resource limits.
3. Should `signalk-container-helper` be a dependency, or should the plugin call the manager's API directly? The
   helper is ESM-only and this plugin is CommonJS. Node 24's `require()` of ES modules should load it; not yet
   tried.
4. Does `marimo pair --url` work through the proxy, streamed responses included, and which way should admins get
   marimo's token: shown by the plugin, or an SSH tunnel?
5. Does marimohub fit: its memory use on a Pi with the `docker` or `local` compute backend, whether
   signalk-container can give it the container API, and whether `proxy-header` accepts SignalK user names?

### Maintainer Decisions

2. Which marimo command: `marimo edit` on the directory, which allows editing and adding notebooks, or
   `marimo run`, which only runs them? Probably `edit`, as an admin-only feature.
   - edit for admins, run for crew
3. Should the bundled notebooks be copied into `notebooksDir` on first start, or read from the plugin's copy, with
   the local directory only overriding? Copying lets users edit them in place. Reading from the plugin keeps them
   updated.
   - Read from plugin's copy and let users fork them, and by default the fork hides the original
4. Should non-admin users ever be able to open server notebooks, for example with `marimo run` and the kernel's
   read-only token?
   - Yes, it should be possible to create notebook apps, that might run on a chartplotter display (perhaps admin account but anyone on board could access) or on crew devices
