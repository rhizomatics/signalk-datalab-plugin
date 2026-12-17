---
title: signalk-cli Live Stream
description: The pre-built notebook that uses the streaming data feature of signalk-cli to build dynamically updating charts with live SignalK data.
---

## Live Stream With signalk-cli

The **Live Stream With signalk-cli** notebook subscribes to the SignalK delta stream and shows data as it arrives: a chart per path, redrawn every few seconds, and a table of the latest values. It uses the browser's own WebSocket, since signalk-cli's streaming client waits for each message in a way that would block the rest of the notebook in the browser. signalk-cli still builds the subscription and reads the messages. Only data received while the page is open is shown.

Each notebook's opening cell lists the limitations of its approach.

![Streaming Wind Gusts](../assets/screenshots/stream_gusts.png)

## Source

{{ notebook_source("live_stream.py") }}
