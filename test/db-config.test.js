const { test } = require("node:test");
const assert = require("node:assert/strict");
const mysql = require("mysql2/promise");

const dbPath = require.resolve("../src/config/db");

function loadConfig(ssl, provider) {
  const originalSsl = process.env.MYSQL_SSL;
  const originalProvider = process.env.DB_PROVIDER;
  const originalCreatePool = mysql.createPool;
  let options;
  try {
    if (ssl === undefined) delete process.env.MYSQL_SSL;
    else process.env.MYSQL_SSL = ssl;
    if (provider === undefined) delete process.env.DB_PROVIDER;
    else process.env.DB_PROVIDER = provider;
    mysql.createPool = (config) => {
      options = config;
      return {};
    };
    delete require.cache[dbPath];
    require(dbPath);
    return options;
  } finally {
    delete require.cache[dbPath];
    mysql.createPool = originalCreatePool;
    if (originalSsl === undefined) delete process.env.MYSQL_SSL;
    else process.env.MYSQL_SSL = originalSsl;
    if (originalProvider === undefined) delete process.env.DB_PROVIDER;
    else process.env.DB_PROVIDER = originalProvider;
  }
}

test("local MySQL does not enable TLS by default", () => {
  assert.equal(loadConfig(undefined).ssl, undefined);
  assert.equal(loadConfig("false").ssl, undefined);
});

test("TiDB TLS verifies the certificate and server identity", () => {
  assert.deepEqual(loadConfig("true").ssl, {
    rejectUnauthorized: true,
    verifyIdentity: true,
  });
});

test("invalid TLS settings fail instead of silently disabling TLS", () => {
  assert.throws(() => loadConfig("yes"), /MYSQL_SSL must be/);
});

test("TiDB uses its own credentials and always enables verified TLS", () => {
  const keys = ["TIDB_HOST", "TIDB_PORT", "TIDB_USERNAME", "TIDB_PASSWORD", "TIDB_DATABASE"];
  const originals = Object.fromEntries(keys.map((key) => [key, process.env[key]]));
  try {
    Object.assign(process.env, {
      TIDB_HOST: "tidb.example.com",
      TIDB_PORT: "4000",
      TIDB_USERNAME: "prefix.user",
      TIDB_PASSWORD: "password",
      TIDB_DATABASE: "test",
    });
    const config = loadConfig("false", "tidb");
    assert.equal(config.host, "tidb.example.com");
    assert.equal(config.port, 4000);
    assert.equal(config.user, "prefix.user");
    assert.equal(config.password, "password");
    assert.equal(config.database, "test");
    assert.deepEqual(config.ssl, { rejectUnauthorized: true, verifyIdentity: true });
  } finally {
    for (const key of keys) {
      if (originals[key] === undefined) delete process.env[key];
      else process.env[key] = originals[key];
    }
  }
});

test("unknown database providers fail explicitly", () => {
  assert.throws(() => loadConfig(undefined, "other"), /DB_PROVIDER must be/);
});

test("configured CA certificate is loaded for TLS connections", () => {
  const fs = require("node:fs");
  const originalPath = process.env.CA_CERTIFICATE_PATH;
  const originalRead = fs.readFileSync;
  try {
    process.env.CA_CERTIFICATE_PATH = "test-ca.pem";
    fs.readFileSync = (path, ...args) =>
      path === "test-ca.pem" ? "test certificate" : originalRead(path, ...args);
    assert.equal(loadConfig(undefined, "tidb").ssl.ca, "test certificate");
  } finally {
    fs.readFileSync = originalRead;
    if (originalPath === undefined) delete process.env.CA_CERTIFICATE_PATH;
    else process.env.CA_CERTIFICATE_PATH = originalPath;
  }
});

test("a missing configured CA certificate fails explicitly", () => {
  const originalPath = process.env.CA_CERTIFICATE_PATH;
  try {
    process.env.CA_CERTIFICATE_PATH = "nonexistent-test-ca.pem";
    assert.throws(() => loadConfig(undefined, "tidb"), /ENOENT/);
  } finally {
    if (originalPath === undefined) delete process.env.CA_CERTIFICATE_PATH;
    else process.env.CA_CERTIFICATE_PATH = originalPath;
  }
});
