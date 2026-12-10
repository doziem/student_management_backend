const mysql = require("mysql2/promise");
const fs = require("node:fs");
const { databaseEnv } = require("./databaseEnv");

const { provider, names } = databaseEnv();
const mysqlSsl = process.env.MYSQL_SSL;
if (mysqlSsl && mysqlSsl !== "true" && mysqlSsl !== "false") {
  throw new Error('MYSQL_SSL must be "true" or "false"');
}
const caCertificatePath = process.env.CA_CERTIFICATE_PATH;
const tlsEnabled = provider === "tidb" || mysqlSsl === "true";
const ssl = tlsEnabled
  ? {
      rejectUnauthorized: true,
      verifyIdentity: true,
      ...(caCertificatePath && { ca: fs.readFileSync(caCertificatePath, "utf8") }),
    }
  : undefined;

const pool = mysql.createPool({
  host: process.env[names.host],
  port: Number(process.env[names.port]),
  user: process.env[names.user],
  password: process.env[names.password],
  database: process.env[names.database],
  ...(ssl && { ssl }),
  waitForConnections: true,
  connectionLimit: 10,
  namedPlaceholders: false,
  dateStrings: true,
  decimalNumbers: true,
});

// Runs fn(connection) inside a transaction; commits on success, rolls back on error.
async function withTransaction(fn) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

module.exports = { pool, withTransaction };
