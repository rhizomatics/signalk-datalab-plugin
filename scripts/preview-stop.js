// Stops the preview started by npm run preview (scripts/preview.js), from the pid it records.
const fs = require("node:fs");
const path = require("node:path");

const pidFile = path.join(__dirname, "..", ".cache", "preview.pid");

let pid;
try {
  pid = Number(fs.readFileSync(pidFile, "utf8").trim());
} catch {
  console.log("No preview running");
  process.exit(0);
}

try {
  process.kill(pid, "SIGTERM");
  console.log(`Stopped preview (pid ${pid})`);
} catch (err) {
  if (err.code !== "ESRCH") throw err;
  console.log(`Preview (pid ${pid}) was not running`);
  fs.rmSync(pidFile, { force: true });
}
