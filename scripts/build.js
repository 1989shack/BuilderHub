"use strict";

const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const pageDir = path.join(root, "page");
const publicDir = path.join(root, "public");
const dataDir = path.join(root, "data");
const outputDir = path.join(root, "frontend", "build");

function copyDirectory(source, destination) {
  if (fs.existsSync(source)) {
    fs.cpSync(source, destination, { recursive: true });
  }
}

if (!fs.existsSync(pageDir)) {
  throw new Error("Required source directory not found: page/");
}

fs.rmSync(outputDir, { recursive: true, force: true });
fs.mkdirSync(outputDir, { recursive: true });

for (const entry of fs.readdirSync(pageDir, { withFileTypes: true })) {
  if (!entry.isFile() || !entry.name.endsWith(".html")) continue;
  const source = path.join(pageDir, entry.name);
  const destination = path.join(outputDir, entry.name);
  fs.copyFileSync(source, destination);

  if (entry.name === "home.html") {
    fs.copyFileSync(source, path.join(outputDir, "index.html"));
  }

  // The source file contains a legacy space in its name; the app links to the
  // conventional hyphenated route, so emit both names in the build artifact.
  if (entry.name === "project- detail.html") {
    fs.copyFileSync(source, path.join(outputDir, "project-detail.html"));
  }
}

copyDirectory(publicDir, path.join(outputDir, "public"));
copyDirectory(dataDir, path.join(outputDir, "data"));

if (!fs.existsSync(path.join(outputDir, "index.html"))) {
  throw new Error("Build did not produce frontend/build/index.html");
}
if (!fs.existsSync(path.join(outputDir, "project-detail.html"))) {
  throw new Error("Build did not produce frontend/build/project-detail.html");
}

process.stdout.write("BuilderHub build complete: frontend/build\n");
