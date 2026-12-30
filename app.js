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
  "/project-detail": "/project-detail.html",
  "/builders": "/builders.html",
  "/builder": "/builder.html",
  "/admin": "/admin.html",
  "/profile": "/profile.html",
  "/dashboard": "/dashboard.html",
  "/sign-in": "/sign-in.html"
};

function sendJson(res, statusCode, body) {
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff"
  });
  res.end(JSON.stringify(body));
}


async function readRequestBody(req, maxBytes = 65536) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error("request_too_large"));
        chunks.length = 0;
        req.removeAllListeners("data");
        req.resume();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

async function proxyGaihp(apiPath, req, res) {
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

    const headers = { Accept: "application/json" };
    if (req.headers.authorization) headers.Authorization = req.headers.authorization;
    let body;
    if (req.method === "POST" || req.method === "PATCH") {
      body = await readRequestBody(req);
      if (body && body.length) {
        headers["Content-Type"] = req.headers["content-type"] || "application/json";
      }
    }

    const target = new URL(apiPath, base);
    const upstream = await fetch(target, {
      method: req.method,
      headers,
      body: body && body.length ? body : undefined,
      signal: AbortSignal.timeout(15000)
    });
    const responseBody = await upstream.text();
    res.writeHead(upstream.status, {
      "Content-Type": upstream.headers.get("content-type") || "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff"
    });
    res.end(responseBody);
  } catch (error) {
    if (error && error.message === "request_too_large") {
      if (!res.headersSent) sendJson(res, 413, { status: "request_too_large" });
      return;
    }
    process.stderr.write(`GAIHP proxy failed (${apiPath}): ${error && error.name ? error.name : "Error"}\n`);
    sendJson(res, 502, { status: "upstream_unavailable", service: "GAIHP" });
  }
}

function createServer() {
  return http.createServer((req, res) => {
    if (!["GET", "HEAD", "POST", "PATCH"].includes(req.method)) {
      res.writeHead(405, { Allow: "GET, HEAD, POST, PATCH", "X-Content-Type-Options": "nosniff" });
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
    if (pathname === "/api/config") {
      if (req.method !== "GET" && req.method !== "HEAD") {
        res.writeHead(405, { Allow: "GET, HEAD", "X-Content-Type-Options": "nosniff" });
        res.end("Method Not Allowed");
        return;
      }
      sendJson(res, 200, {
        firebaseProjectId: process.env.FIREBASE_PROJECT_ID || null,
        firebaseWebApiKey: process.env.FIREBASE_WEB_API_KEY || null
      });
      return;
    }
    if (pathname === "/api/gaihp/health" && ["GET", "HEAD"].includes(req.method)) {
      void proxyGaihp("/api/v1/health", req, res);
      return;
    }
    if (pathname === "/api/gaihp/services" && ["GET", "HEAD"].includes(req.method)) {
      void proxyGaihp("/api/v1/services", req, res);
      return;
    }
    if (pathname === "/api/gaihp/identity/me" && ["GET", "HEAD"].includes(req.method)) {
      void proxyGaihp("/api/v1/identity/me", req, res);
      return;
    }
    if (pathname === "/api/gaihp/marketplace/projects") {
      if (!["GET", "HEAD", "POST"].includes(req.method)) {
        res.writeHead(405, { Allow: "GET, HEAD, POST", "X-Content-Type-Options": "nosniff" });
        res.end("Method Not Allowed");
        return;
      }
      void proxyGaihp("/api/v1/marketplace/projects", req, res);
      return;
    }
    if (pathname === "/api/gaihp/marketplace/me/projects" && ["GET", "HEAD"].includes(req.method)) {
      void proxyGaihp("/api/v1/marketplace/me/projects", req, res);
      return;
    }
    if (pathname === "/api/gaihp/marketplace/me/profile" && ["GET", "HEAD"].includes(req.method)) {
      void proxyGaihp("/api/v1/marketplace/me/profile", req, res);
      return;
    }
    if (pathname === "/api/gaihp/marketplace/profile" && req.method === "POST") {
      void proxyGaihp("/api/v1/marketplace/profile", req, res);
      return;
    }
    if (pathname === "/api/gaihp/marketplace/admin/projects" && ["GET", "HEAD"].includes(req.method)) {
      void proxyGaihp("/api/v1/marketplace/admin/projects", req, res);
      return;
    }
    if (pathname === "/api/gaihp/marketplace/builders" && ["GET", "HEAD"].includes(req.method)) {
      void proxyGaihp("/api/v1/marketplace/builders", req, res);
      return;
    }
    const projectStatusMatch = pathname.match(/^\/api\/gaihp\/marketplace\/projects\/([0-9a-fA-F-]{36})\/status$/);
    if (projectStatusMatch && req.method === "PATCH") {
      void proxyGaihp(`/api/v1/marketplace/projects/${projectStatusMatch[1]}/status${new URL(req.url || "/", "http://localhost").search}`, req, res);
      return;
    }
    const projectDetailMatch = pathname.match(/^\/api\/gaihp\/marketplace\/projects\/([0-9a-fA-F-]{36})$/);
    if (projectDetailMatch && ["GET", "HEAD"].includes(req.method)) {
      void proxyGaihp(`/api/v1/marketplace/projects/${projectDetailMatch[1]}`, req, res);
      return;
    }
    const builderDetailMatch = pathname.match(/^\/api\/gaihp\/marketplace\/builders\/([A-Za-z0-9_-]{1,128})$/);
    if (builderDetailMatch && ["GET", "HEAD"].includes(req.method)) {
      void proxyGaihp(`/api/v1/marketplace/builders/${encodeURIComponent(builderDetailMatch[1])}`, req, res);
      return;
    }
    if (pathname.startsWith("/api/gaihp/")) {
      sendJson(res, 404, { status: "not_found" });
      return;
    }

    if (req.method !== "GET" && req.method !== "HEAD") {
      res.writeHead(405, { Allow: "GET, HEAD", "X-Content-Type-Options": "nosniff" });
      res.end("Method Not Allowed");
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
