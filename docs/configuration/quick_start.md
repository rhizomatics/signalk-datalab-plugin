---
title: Quick Start
icon: material/rocket-launch
description: Quickly install and get operational
---

# Quick Start

- Install from the SignalK **App Store**
- Launch the _Data Lab_ from the **Webapps** link on SignalK main menu

The page then moves itself to the plugin's own address, `/plugins/signalk-datalab-plugin/ui`, where Data Lab can send the headers that let notebooks start quickly (see [HTTPS or HTTP](#https-or-http)). On SignalK server 2.31 or later this works for any logged-in user, including read-only ones; on older servers only admins can use that address, and everyone else stays on the **Webapps** one, which works but starts more slowly.

You'll need a _History Provider_ running to capture the SignalK data, such as **signalk-parquet**, **signalk-to-influxdb2** or **signalk-questdb**. If you have **Kip** set up as a plotter, it can also act as a history provider. Without one of these, there's nothing to be queried for data, only raw data files.
