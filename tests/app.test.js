"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");

process.env.GAIHP_API_BASE_URL = "https://gaihp-staging.example";
process.env.FIREBASE_PROJECT_ID = "shack-4649d";
process.env.FIREBASE_WEB_API_KEY = "";

const { createServer } = require("../app");
const server = createServer();
let baseUrl;
let originalFetch;

test.before(async () => {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  baseUrl = `http://127.0.0.1:${address.port}`;
  originalFetch = global.fetch;
});

test.after(async () => {
  global.fetch = originalFetch;
  server.close();
  await once(server, "close");
});

test("health endpoint reports BuilderHub liveness", async () => {
  const response = await fetch(`${baseUrl}/health`);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { status: "ok", service: "BuilderHub" });
});

test("friendly marketplace routes serve the generated pages", async () => {
  for (const route of ["/projects", "/project-create", "/project-detail", "/builders", "/builder", "/profile", "/dashboard", "/admin", "/sign-in"]) {
    const response = await fetch(`${baseUrl}${route}`);
    assert.equal(response.status, 200, route);
    assert.match(response.headers.get("content-type"), /text\/html/);
  }
});

test("runtime config exposes only public Firebase web configuration", async () => {
  const response = await fetch(`${baseUrl}/api/config`);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    firebaseProjectId: "shack-4649d",
    firebaseWebApiKey: null
  });
});

test("marketplace proxy targets the fixed GAIHP API route", async () => {
  let calledUrl;
  let calledOptions;
  global.fetch = async (url, options) => {
    calledUrl = String(url);
    calledOptions = options;
    return new Response(JSON.stringify([{ id: "p-1", title: "Published project" }]), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    });
  };
  const response = await originalFetch(`${baseUrl}/api/gaihp/marketplace/projects`);
  assert.equal(response.status, 200);
  assert.equal(calledUrl, "https://gaihp-staging.example/api/v1/marketplace/projects");
  assert.equal(calledOptions.method, "GET");
  assert.deepEqual(await response.json(), [{ id: "p-1", title: "Published project" }]);
  global.fetch = originalFetch;
});

test("marketplace proxy forwards bearer identity only to the fixed upstream", async () => {
  let calledUrl;
  let calledOptions;
  global.fetch = async (url, options) => {
    calledUrl = String(url);
    calledOptions = options;
    return new Response(JSON.stringify([{ id: "p-2", title: "New project" }]), {
      status: 201,
      headers: { "Content-Type": "application/json" }
    });
  };
  const response = await originalFetch(`${baseUrl}/api/gaihp/marketplace/projects`, {
    method: "POST",
    headers: {
      Authorization: "Bearer test-firebase-token",
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ title: "New project" })
  });
  assert.equal(response.status, 201);
  assert.equal(calledUrl, "https://gaihp-staging.example/api/v1/marketplace/projects");
  assert.equal(calledOptions.headers.Authorization, "Bearer test-firebase-token");
  assert.equal(calledOptions.body, JSON.stringify({ title: "New project" }));
  global.fetch = originalFetch;
});

test("unmapped GAIHP routes are not an open proxy", async () => {
  const response = await fetch(`${baseUrl}/api/gaihp/anything`);
  assert.equal(response.status, 404);
  assert.deepEqual(await response.json(), { status: "not_found" });
});

test("non-GET methods cannot mutate static pages", async () => {
  const response = await fetch(`${baseUrl}/projects`, { method: "POST" });
  assert.equal(response.status, 405);
});
