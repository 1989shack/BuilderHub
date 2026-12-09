
"use strict";

module.exports = function handler(req, res) {
  const pathname = (req.url || "/").split("?")[0];

  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("X-Content-Type-Options", "nosniff");

  if (pathname !== "/") {
    res.statusCode = 404;
    res.end(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Page Not Found | 1989shack</title>
</head>
<body>
  <main>
    <h1>404 — Page Not Found</h1>
    <p>This platform route has not been released yet.</p>
    <a href="/">Return to the main gate</a>
  </main>
</body>
</html>`);
    return;
  }

  res.statusCode = 200;
  res.end(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>1989shack.com | GAIHP</title>
</head>
<body>
  <main>
    <h1>1989shack.com</h1>
    <h2>Global Architecture Infrastructure Hosting Platform</h2>
    <p>Backbone: Node.js serverless runtime</p>
    <p>Status: BACKBONE ONLINE</p>
    <p>Repository: BuilderHub</p>
    <p>V1.0 remains the source of record.</p>
  </main>
</body>
</html>`);
};



