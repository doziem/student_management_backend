const { databaseEnv } = require("./databaseEnv");

function loadEnv() {
  require("dotenv").config();

  const { names } = databaseEnv();
  const required = [...Object.values(names), "JWT_SECRET"];

  const missing = required.filter((name) => !process.env[name]?.trim());
  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
  }
}

module.exports = { loadEnv };
