---
title: HTTPS or HTTP
icon: material/web
description: Choosing a https or http configuration and the implications
---

# HTTPS or HTTP

> [!TIP]
> Notebooks work over plain `http` as well as `https`. With a secure (`https`) address you can also stop a long-running cell. See [HTTPS or HTTP](#https-or-http).

The notebooks run Python in the browser in a background worker. To stop a cell while it's running, marimo needs memory shared with that worker, which the browser only allows when the page is in _cross-origin isolation_. Data Lab sends the headers that ask for it (`Cross-Origin-Opener-Policy` and `Cross-Origin-Embedder-Policy`), but browsers only honour them on a secure address: `https://...`, or `http://localhost`.

On a plain `http` address, such as `http://10.0.0.5` or `http://openplotter.local:3000`, the browser ignores those headers. The notebooks work the same, except that a running cell can't be interrupted, and the browser console shows "interrupts are not available".

The first visit to a notebook is slow whichever address you use: the browser downloads Python and the notebook's packages (about 28 MB for DuckDB and its dependencies) from the internet, then keeps them for next time.

To check, open the browser's developer console on a Data Lab page and type `crossOriginIsolated`. `true` means interrupts are available.

Ways to get it:

- **Switch on `ssl` in the SignalK server settings.** SignalK then serves `https` with a self-signed certificate, and redirects `http` links to it. Each device shows a certificate warning, which you accept once, until you set up a proper certificate. This works for every browser.
- **Chrome or Edge on a single device:** in `chrome://flags/#unsafely-treat-insecure-origin-as-secure`, add the server's address (e.g. `http://10.0.0.5`) and relaunch the browser. This affects only that browser, and has no equivalent in Safari.
- **Use the browser on the server itself**, via `http://localhost`.
