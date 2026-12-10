require("dotenv").config();

const fs = require("node:fs/promises");
const path = require("node:path");
const { pool } = require("../src/config/db");
const { databaseEnv } = require("../src/config/databaseEnv");
const { migrateClassSubjectTerm } = require("./tidbMigration009");

const migrationsDirectory = path.join(__dirname, "migrations");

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

    if (databaseEnv().provider === "tidb" && filename === "009_add_class_subject_term.sql") {
      await migrateClassSubjectTerm(pool);
    } else {
      const migrationSql = await fs.readFile(
        path.join(migrationsDirectory, filename),
        "utf8",
      );
      await pool.query(migrationSql);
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
