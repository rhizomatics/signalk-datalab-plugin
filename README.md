# SignalK Data Lab

[![Signal K Registry Score](https://shields.io)](<https://[img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fsignalk.org%2Fsignalk-plugin-registry%2Fplugins%2Frhizomatics__signalk-datalab-plugin.json&query=%24..%5B%27server%40stable%27%5D.composite%5B-1%5D&suffix=%2F100&label=Signal%20K%20Score&color=brightgreen](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fsignalk.org%2Fsignalk-plugin-registry%2Fplugins%2Frhizomatics__signalk-datalab-plugin.json&query=%24.versions%5B%270.7.2%27%5D%5B%27server%40stable%27%5D.composite&suffix=%2F100&label=Signal%20K%20Score&color=brightgreen)>) [![npm version](https://img.shields.io/npm/v/@rhizomatics/signalk-datalab-plugin.svg)](https://www.npmjs.com/package/@rhizomatics/signalk-datalab-plugin) [![npm downloads](https://img.shields.io/npm/dm/@rhizomatics/signalk-datalab-plugin.svg)](https://www.npmjs.com/package/@rhizomatics/signalk-datalab-plugin) [![SignalK Plugin CI](https://github.com/rhizomatics/signalk-datalab-plugin/actions/workflows/signalk-ci.yml/badge.svg)](https://github.com/rhizomatics/signalk-datalab-plugin/actions/workflows/signalk-ci.yml) [![License](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](https://github.com/rhizomatics/signalk-datalab-plugin/blob/main/LICENSE) [![boat tech directory](https://boat-tech-directory.rhizomatics.org.uk/images/badge.svg)](https://boat-tech-directory.rhizomatics.org.uk) [![managed by hq](https://raw.githubusercontent.com/rhizomatics/hq/main/assets/badge-managed-by-hq.svg)](https://hq.rhizomatics.org.uk/)

This plugin offers a variety of **Data Notebooks**, using [Marimo](https://marimo.io) and Python. Notebooks run [entirely in the browser](https://docs.marimo.io/guides/wasm/), using WebAssembly (WASM) to keep the server load minimal and best suited to Raspberry Pi, NanoPi etc servers.

It comes with several _experiments_, working notebooks that use different ways to pull selected paths out of the SignalK History API and demonstration of how the data can be tabulated, charted or otherwise analyzed.

[Live demo: Performance Polars](https://signalk-datalab.rhizomatics.org.uk/notebooks/try-performance-polars/)

Use the [Quick Start](docs/configuration/quick_start.md) to get up and running.

## Home Page

![Notebook Gallery](docs/assets/screenshots/gallery.png)

> [!NOTE]
> **Why Marimo and not Jupyter?**
> Marimo has notebooks that are pure Python scripts, and DAG-aware. The 'DAG' here refers to a 'directed acyclic graph', and in simple terms means it works out which cells are stale and need to be recalculated because cells they depend on have changed - like Excel does.

## Also Try

- [signalk-cli](https://pypi.org/project/signalk-cli/) - A Python based CLI for extracting data and exploring paths on the SignalK APIs, with output to CSV or Apache Arrow dataframe (Feather). Also useful as a Python API for your own code.
- More [SignalK plugins from Rhizomatics](https://www.rhizomatics.org.uk/sailing/) including support for eInk shelf labels (including LLM generated images using SignalK data), Bluetti powerbanks, using Teltonika modems as SignalK notifiers, squelching noisy SignalK deltas and more.
- The [Boat Tech Directory](https://boat-tech-directory.rhizomatics.org.uk/) for the most comprehensive guide on the Internet to boat tech blogs, vendors, open source projects and more.
