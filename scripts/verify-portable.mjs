import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { cp, mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = fileURLToPath(new URL("../", import.meta.url));
const scratch = await mkdtemp(path.join(root, "artifacts/portable-"));
await cp(path.join(root, "dist"), path.join(scratch, "dist"), {
  recursive: true,
});
await mkdir(path.join(scratch, "scripts"));
await cp(
  path.join(root, "scripts/serve.mjs"),
  path.join(scratch, "scripts/serve.mjs"),
);
await cp(path.join(root, "package.json"), path.join(scratch, "package.json"));
const server = spawn(
  process.execPath,
  ["scripts/serve.mjs", "--host", "127.0.0.1", "--port", "4174"],
  { cwd: scratch, stdio: ["ignore", "pipe", "pipe"] },
);
let stderr = "";
server.stderr.on("data", (chunk) => {
  stderr += chunk.toString();
});
try {
  await new Promise((resolve, reject) => {
    const timeout = setTimeout(
      () => reject(new Error("Portable static server readiness timed out.")),
      15000,
    );
    server.stdout.on("data", (chunk) => {
      if (chunk.toString().includes("HLS static preview ready")) {
        clearTimeout(timeout);
        resolve();
      }
    });
    server.on("exit", (code) => {
      clearTimeout(timeout);
      reject(new Error(`Portable server exited ${code}: ${stderr}`));
    });
    server.on("error", (error) => {
      clearTimeout(timeout);
      reject(error);
    });
  });
  const response = await fetch("http://127.0.0.1:4174/");
  assert.equal(response.status, 200);
  assert.ok(
    response.headers
      .get("content-security-policy")
      .includes("connect-src 'none'"),
  );
  const html = await response.text();
  assert.ok(html.includes("HLS"));
  const paths = [...html.matchAll(/(?:src|href)="(\.\/assets\/[^\"]+)"/g)].map(
    (m) => m[1],
  );
  assert.ok(paths.length >= 2);
  const assets = [];
  for (const assetPath of paths) {
    const asset = await fetch(new URL(assetPath, "http://127.0.0.1:4174/"));
    assert.equal(asset.status, 200);
    const body = await asset.text();
    assert.ok(body.length > 1000);
    assets.push({
      path: assetPath,
      status: asset.status,
      characters: body.length,
    });
  }
  const methods = await fetch("http://127.0.0.1:4174/", { method: "POST" });
  assert.equal(methods.status, 405);
  const source = await readFile(
    path.join(scratch, "scripts/serve.mjs"),
    "utf8",
  );
  assert.ok(!source.includes("node_modules"));
  const report = {
    status: "passed",
    testedAt: new Date().toISOString(),
    node: process.version,
    environment: process.platform,
    scope:
      "Fresh temporary folder containing dist, package.json, and the dependency-free static server; no node_modules copied.",
    htmlStatus: response.status,
    assets,
    postStatus: methods.status,
  };
  await mkdir(path.join(root, "qa"), { recursive: true });
  await writeFile(
    path.join(root, "qa/portable-startup.json"),
    JSON.stringify(report, null, 2),
  );
  console.log(
    "PASS: prebuilt static app starts from a fresh folder without node_modules; HTML/JS/CSS served, connection policy checked, POST rejected.",
  );
} finally {
  if (server.exitCode === null && server.signalCode === null) {
    server.kill("SIGTERM");
    await once(server, "exit");
  }
}
