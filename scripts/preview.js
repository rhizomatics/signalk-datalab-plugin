// Local preview of the WASM build in public/.
// The notebook calls the SignalK API on its own origin, so /signalk/* is
// proxied to a real server (SIGNALK_URL, default http://localhost:3000).
const fs = require("node:fs");
const http = require("node:http");
const https = require("node:https");
const path = require("node:path");
const express = require("express");

const root = path.join(__dirname, "..");
const port = Number(process.env.PORT || 8080);
// Where the running preview's pid is kept, for npm run preview:stop
const pidFile = path.join(root, ".cache", "preview.pid");
const target = new URL(process.env.SIGNALK_URL || "http://localhost:3000");
const client = target.protocol === "https:" ? https : http;

const web = express();

// Cross-origin isolation, which marimo needs to interrupt a running cell; see the
// matching comment in src/index.ts.
web.use((_req, res, next) => {
  res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
  res.setHeader("Cross-Origin-Embedder-Policy", "require-corp");
  next();
});

web.use("/signalk", (req, res) => {
  const upstream = client.request(
    {
      protocol: target.protocol,
      hostname: target.hostname,
      port: target.port,
      method: req.method,
      path: req.originalUrl,
      headers: { ...req.headers, host: target.host },
    },
    (upRes) => {
      res.writeHead(upRes.statusCode, upRes.headers);
      upRes.pipe(res);
    },
  );
  upstream.on("error", (err) => {
    res.status(502).send(`SignalK proxy error (${target.origin}): ${err.code || err.message}`);
  });
  req.pipe(upstream);
});

web.use(express.static(path.join(root, "public")));

// Express 5 calls this on a failed listen too, with the error
const server = web.listen(port, (err) => {
  if (err?.code === "EADDRINUSE") {
    console.error(`Port ${port} is in use: is a preview already running? Stop it with npm run preview:stop`);
    process.exit(1);
  }
  if (err) throw err;
  fs.mkdirSync(path.dirname(pidFile), { recursive: true });
  fs.writeFileSync(pidFile, String(process.pid));
  console.log(`Data Lab preview on http://localhost:${port}/ (SignalK API -> ${target.origin})`);
  console.log("Stop: npm run preview:stop");
});

function removePidFile() {
  try {
    if (fs.readFileSync(pidFile, "utf8").trim() === String(process.pid)) fs.rmSync(pidFile);
  } catch {
    // already gone
  }
}
process.on("exit", removePidFile);
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(signal, () => process.exit(0));

// WebSocket connections (the Live Stream notebook's /signalk/v1/stream) arrive
// as upgrade requests, which express doesn't see, so forward them separately
server.on("upgrade", (req, socket, head) => {
  if (!req.url.startsWith("/signalk")) {
    socket.destroy();
    return;
  }
  const upstream = client.request({
    protocol: target.protocol,
    hostname: target.hostname,
    port: target.port,
    method: req.method,
    path: req.url,
    headers: { ...req.headers, host: target.host },
  });
  upstream.on("upgrade", (upRes, upSocket, upHead) => {
    const headers = [];
    for (let i = 0; i < upRes.rawHeaders.length; i += 2) {
      headers.push(`${upRes.rawHeaders[i]}: ${upRes.rawHeaders[i + 1]}`);
    }
    socket.write(`HTTP/1.1 101 Switching Protocols\r\n${headers.join("\r\n")}\r\n\r\n`);
    if (upHead.length) socket.write(upHead);
    if (head.length) upSocket.write(head);
    upSocket.pipe(socket).pipe(upSocket);
    upSocket.on("error", () => socket.destroy());
    socket.on("error", () => upSocket.destroy());
  });
  // The server answered without upgrading, e.g. 401 when security is on
  upstream.on("response", (upRes) => {
    socket.end(`HTTP/1.1 ${upRes.statusCode} ${upRes.statusMessage}\r\n\r\n`);
  });
  upstream.on("error", () => socket.destroy());
  upstream.end();
});
