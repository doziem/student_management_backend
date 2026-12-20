require("dotenv").config();

const fs = require("node:fs/promises");
const path = require("node:path");
const { pool } = require("../src/config/db");
const { databaseEnv } = require("../src/config/databaseEnv");
const { migrateClassSubjectTerm } = require("./tidbMigration009");
const { migrateCombinedResults } = require("./tidbMigration015");

const migrationsDirectory = path.join(__dirname, "migrations");

const splitStatements = (sql) => {
  const statements = [];
  let start = 0;
  let quote = null;
  let lineComment = false;
  let blockComment = false;

  for (let index = 0; index < sql.length; index += 1) {
    const char = sql[index];
    const next = sql[index + 1];

    if (lineComment) {
      if (char === "\n") lineComment = false;
      continue;
    }
    if (blockComment) {
      if (char === "*" && next === "/") {
        blockComment = false;
        index += 1;
      }
      continue;
    }
    if (!quote && char === "-" && next === "-") {
      lineComment = true;
      index += 1;
      continue;
    }
    if (!quote && char === "/" && next === "*") {
      blockComment = true;
      index += 1;
      continue;
    }
    if (quote) {
      if (char === "\\" ) {
        index += 1;
      } else if (char === quote) {
        if (sql[index + 1] === quote) index += 1;
        else quote = null;
      }
      continue;
    }
    if (char === "'" || char === '"' || char === "`") {
      quote = char;
      continue;
    }
    if (char === ";") {
      const statement = sql.slice(start, index).trim();
      if (statement) statements.push(statement);
      start = index + 1;
    }
  }

  const lastStatement = sql.slice(start).trim();
  if (lastStatement) statements.push(lastStatement);
  return statements;
};

async function migrate() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      filename VARCHAR(255) NOT NULL PRIMARY KEY,
      applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  const [appliedRows] = await pool.query(
    "SELECT filename FROM schema_migrations",
  );
  const appliedMigrations = new Set(
    appliedRows.map((row) => row.filename),
  );
  const migrationFiles = (await fs.readdir(migrationsDirectory))
    .filter((filename) => filename.endsWith(".sql"))
    .sort();

  for (const filename of migrationFiles) {
    if (appliedMigrations.has(filename)) continue;

    if (filename === "009_add_class_subject_term.sql" && databaseEnv().provider === "tidb") {
      await migrateClassSubjectTerm(pool);
    } else if (filename === "015_combine_result_components.sql") {
      await migrateCombinedResults(pool);
    } else {
      const migrationSql = await fs.readFile(
        path.join(migrationsDirectory, filename),
        "utf8",
      );
      for (const statement of splitStatements(migrationSql)) {
        await pool.query(statement);
      }
    }
    await pool.execute("INSERT INTO schema_migrations (filename) VALUES (?)", [
      filename,
    ]);
    console.log(`Applied migration: ${filename}`);
  }
}

migrate()
  .catch((error) => {
    console.error("Migration failed:", error.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
