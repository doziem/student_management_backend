const { test } = require("node:test");
const assert = require("node:assert/strict");
const { migrateClassSubjectTerm } = require("../db/tidbMigration009");

test("TiDB migration resumes after creating the column", async () => {
  const queries = [];
  const pool = {
    async query(sql) {
      queries.push(sql);
      if (sql.startsWith("SHOW COLUMNS")) return [[{}]];
      if (sql.startsWith("SHOW INDEX")) return [[]];
      return [{}];
    },
  };
  await migrateClassSubjectTerm(pool);
  assert.equal(queries.length, 3);
  assert.match(queries[2], /ADD UNIQUE KEY uq_class_subject_term/);
});

test("TiDB migration skips steps that are already complete", async () => {
  const queries = [];
  await migrateClassSubjectTerm({
    async query(sql) {
      queries.push(sql);
      return [[{}]];
    },
  });
  assert.equal(queries.length, 2);
});
