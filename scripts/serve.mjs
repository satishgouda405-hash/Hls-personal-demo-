import http from "node:http";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(fileURLToPath(new URL("../dist/", import.meta.url)));
const args = process.argv.slice(2);
const value = (flag, fallback) => {
  const i = args.indexOf(flag);
  return i >= 0 ? args[i + 1] : fallback;
};
const port = Number(value("--port", process.env.PORT || "4173"));
const host = value("--host", "127.0.0.1");
const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".json": "application/json",
  ".png": "image/png",
  ".ico": "image/x-icon",
};
const csp =
  "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'none'; object-src 'none'; base-uri 'self'; form-action 'none'; frame-src 'none'; worker-src 'none'";
try {
  await stat(path.join(root, "index.html"));
} catch {
  console.error(
    "Built app not found. Run npm install and npm run build first, or use the complete downloadable project with dist included.",
  );
  process.exit(1);
}
const server = http.createServer(async (req, res) => {
  res.setHeader("Content-Security-Policy", csp);
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  );
  res.setHeader("Cache-Control", "no-store");
  if (!["GET", "HEAD"].includes(req.method || "")) {
    res.writeHead(405, { Allow: "GET, HEAD" });
    res.end("Static files only.");
    return;
  }
  try {
    const url = new URL(req.url || "/", "http://local.invalid");
    if (url.search) {
      res.writeHead(400);
      res.end("Query requests are not used by this app.");
      return;
    }
    const relative =
      decodeURIComponent(url.pathname) === "/"
        ? "index.html"
        : decodeURIComponent(url.pathname).replace(/^\/+/, "");
    const file = path.resolve(root, relative);
    if (
      !file.startsWith(root + path.sep) &&
      file !== path.join(root, "index.html")
    ) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }
    const extension = path.extname(file);
    if (!mime[extension]) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }
    const data = await readFile(file);
    res.writeHead(200, { "Content-Type": mime[extension] });
    res.end(req.method === "HEAD" ? undefined : data);
  } catch {
    res.writeHead(404);
    res.end("Not found");
  }
});
server.on("error", (error) => {
  console.error(`Cannot start preview: ${error.message}`);
  process.exit(1);
});
server.listen(port, host, () => {
  console.log(`HLS static preview ready at http://${host}:${port}`);
  console.log(
    "Static files only. No API, request-body collection, analytics, or user-content logging.",
  );
  console.log(
    "Personal progress stays in the browser IndexedDB. This server does not store it.",
  );
});
