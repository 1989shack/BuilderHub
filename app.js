"use strict";

const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");

const BUILD_DIR = path.join(__dirname, "frontend", "build");
const PORT = Number(process.env.PORT || 3000);
const HOST = "0.0.0.0";

const CONTENT_TYPES = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
  ".webp": "image/webp"
};

const ROUTES = {
  "/": "/index.html",
  "/home": "/index.html",
  "/home.html": "/index.html",
  "/projects": "/projects.html",
  "/project-create": "/project-create.html",
  "/project-detail": "/project- detail.html"
};

function sendJson(res, statusCode, body) {
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff"
  });
  res.end(JSON.stringify(body));
}

async function proxyPublicGaihp(apiPath, res) {
  const configuredBase = (process.env.GAIHP_API_BASE_URL || "").trim();
  if (!configuredBase) {
    sendJson(res, 503, { status: "not_configured", service: "GAIHP" });
    return;
  }

  try {
    const base = new URL(configuredBase);
    if (base.protocol !== "https:") {
      sendJson(res, 503, { status: "invalid_upstream_configuration", service: "GAIHP" });
      return;
    }

    const target = new URL(apiPath, base);
    const upstream = await fetch(target, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(15000)
    });
    const body = await upstream.text();
    res.writeHead(upstream.status, {
      "Content-Type": upstream.headers.get("content-type") || "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff"
    });
    res.end(body);
  } catch (error) {
    process.stderr.write(`GAIHP public upstream failed (${apiPath}): ${error && error.name ? error.name : "Error"}\n`);
    sendJson(res, 502, { status: "upstream_unavailable", service: "GAIHP" });
  }
}

function createServer() {
  return http.createServer((req, res) => {
    if (req.method !== "GET" && req.method !== "HEAD") {
      res.writeHead(405, { Allow: "GET, HEAD", "X-Content-Type-Options": "nosniff" });
      res.end("Method Not Allowed");
      return;
    }

    let pathname;
    try {
      pathname = decodeURIComponent(new URL(req.url || "/", "http://localhost").pathname);
    } catch {
      res.writeHead(400, { "X-Content-Type-Options": "nosniff" });
      res.end("Bad Request");
      return;
    }

    if (pathname === "/health") {
      sendJson(res, 200, { status: "ok", service: "BuilderHub" });
      return;
    }
    if (pathname === "/api/gaihp/health") {
      void proxyPublicGaihp("/api/v1/health", res);
      return;
    }
    if (pathname === "/api/gaihp/services") {
      void proxyPublicGaihp("/api/v1/services", res);
      return;
    }

    pathname = ROUTES[pathname] || pathname;
    if (pathname.endsWith("/")) pathname += "index.html";

    const filePath = path.resolve(BUILD_DIR, "." + pathname);
    const relativePath = path.relative(BUILD_DIR, filePath);
    if (relativePath.startsWith("..") || path.isAbsolute(relativePath)) {
      res.writeHead(403, { "X-Content-Type-Options": "nosniff" });
      res.end("Forbidden");
      return;
    }

    fs.stat(filePath, (statError, stats) => {
      if (statError || !stats.isFile()) {
        res.writeHead(404, {
          "Content-Type": "text/plain; charset=utf-8",
          "X-Content-Type-Options": "nosniff"
        });
        res.end("Not Found");
        return;
      }

      res.writeHead(200, {
        "Content-Type": CONTENT_TYPES[path.extname(filePath).toLowerCase()] || "application/octet-stream",
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "strict-origin-when-cross-origin"
      });

      if (req.method === "HEAD") {
        res.end();
        return;
      }

      const stream = fs.createReadStream(filePath);
      stream.on("error", () => {
        if (!res.headersSent) res.writeHead(500);
        res.end("Internal Server Error");
      });
      stream.pipe(res);
    });
  });
}

if (require.main === module) {
  const server = createServer();
  server.listen(PORT, HOST, () => {
    process.stdout.write(`BuilderHub listening on http://${HOST}:${PORT}\n`);
  });
  server.on("error", (error) => {
    process.stderr.write(`BuilderHub server error: ${error.message}\n`);
    process.exitCode = 1;
  });
}

module.exports = { createServer };
