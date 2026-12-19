const { test } = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const createHealthRouter = require("../src/routes/health.routes");

const startServer = async (databasePool, healthLogger) => {
  const app = express();
  app.use("/health", createHealthRouter(databasePool, healthLogger));
  const server = await new Promise((resolve) => {
    const listener = app.listen(0, "127.0.0.1", () => resolve(listener));
  });
  return {
    server,
    request: (path) => fetch(`http://127.0.0.1:${server.address().port}/health${path}`),
  };
};

const closeServer = (server) =>
  new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });

test("database health endpoint reports a successful database query", async () => {
  let query;
  const logs = [];
  const { server, request } = await startServer(
    { async query(sql) { query = sql; return [[{ ok: 1 }]]; } },
    { error(...args) { logs.push(args); } },
  );
  try {
    const response = await request("/");
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
      success: true,
      data: { status: "ok", database: "connected" },
    });
    assert.equal(query, "SELECT 1");
    assert.equal(logs.length, 0);
  } finally {
    await closeServer(server);
  }
});

test("database health endpoint returns 503 and logs database failures", async () => {
  const error = new Error("database connection failed");
  const logs = [];
  const { server, request } = await startServer(
    { async query() { throw error; } },
    { error(...args) { logs.push(args); } },
  );
  try {
    const response = await request("/");
    assert.equal(response.status, 503);
    assert.deepEqual(await response.json(), {
      success: false,
      message: "Database unavailable",
    });
    assert.equal(logs.length, 1);
    assert.equal(logs[0][0].err, error);
  } finally {
    await closeServer(server);
  }
});

test("liveness endpoint does not depend on database availability", async () => {
  let queries = 0;
  const { server, request } = await startServer(
    { async query() { queries += 1; throw new Error("unavailable"); } },
    { error() {} },
  );
  try {
    const response = await request("/live");
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
      success: true,
      data: { status: "ok" },
    });
    assert.equal(queries, 0);
  } finally {
    await closeServer(server);
  }
});
