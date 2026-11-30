import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const url = "http://127.0.0.1:4173";
const server = spawn(
  process.execPath,
  [fileURLToPath(new URL("./serve.mjs", import.meta.url))],
  { stdio: ["inherit", "pipe", "inherit"] },
);
let opened = false;
server.stdout.on("data", (chunk) => {
  process.stdout.write(chunk);
  if (opened || !chunk.toString().includes("HLS static preview ready")) return;
  opened = true;
  const command =
    process.platform === "win32"
      ? "cmd"
      : process.platform === "darwin"
        ? "open"
        : "xdg-open";
  const args = process.platform === "win32" ? ["/c", "start", "", url] : [url];
  const browser = spawn(command, args, { stdio: "ignore" });
  browser.on("error", () =>
    console.log(
      `Open ${url} in your browser. Keep this window open while using HLS.`,
    ),
  );
  browser.unref();
  console.log(
    "Keep this window open while using HLS. Press Ctrl+C to stop the static server.",
  );
});
server.on("error", (error) => {
  console.error(`Could not start: ${error.message}`);
  process.exitCode = 1;
});
server.on("exit", (code) => {
  process.exitCode = code ?? 0;
});
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => {
    server.kill(signal);
  });
