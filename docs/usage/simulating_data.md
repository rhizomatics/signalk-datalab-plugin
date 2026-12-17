---
title: Simulating Data
icon: material/database-cog
description: How to simulate SignalK data, for testing or experimentation
---

### Simulating Data

SignalK has several _simulator_ plugins that will generate navigation, environment and similar data. Its also easy to source real live weather data using plugins.

For testing, we recommend [SKsim](https://www.npmjs.com/package/sksim), installed from the App Store. It sends a live stream of position, speed, engine, depth and similar data, which a history provider records as it arrives, so the notebooks get history to work with. Start it from its **Web Apps** page. It can also follow a GPX track at the pace you set, such as the demo passage from the **Geospatial Passage** notebook's **Download GPX**.

> [!NOTE]
> Pasting recorded data such as NMEA sentences into the server's **Data Fiddler** doesn't build up history: the server takes it all in at once, and history providers record it at a single moment.
