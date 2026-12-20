async function migrateCombinedResults(pool) {
  const [columns] = await pool.query("SHOW COLUMNS FROM results");
  const names = new Set(columns.map((column) => column.Field));

  const columnStatements = [
    ["assignment_score", "ALTER TABLE results ADD COLUMN assignment_score DECIMAL(5,2) NOT NULL DEFAULT 0.00"],
    ["test_score", "ALTER TABLE results ADD COLUMN test_score DECIMAL(5,2) NOT NULL DEFAULT 0.00"],
    ["exam_score", "ALTER TABLE results ADD COLUMN exam_score DECIMAL(5,2) NOT NULL DEFAULT 0.00"],
    ["total_score", "ALTER TABLE results ADD COLUMN total_score DECIMAL(5,2) NOT NULL DEFAULT 0.00"],
    ["grade", "ALTER TABLE results ADD COLUMN grade ENUM('A','B','C','D','E','F') NULL"],
  ];

  for (const [name, statement] of columnStatements) {
    if (!names.has(name)) await pool.query(statement);
  }

  if (names.has("exam_type") && names.has("score") && names.has("max_score")) {
    await pool.query(`
      UPDATE results r
      JOIN (
        SELECT enrollment_id, subject_id, term,
               COALESCE(MAX(CASE WHEN exam_type = 'assignment' THEN score / max_score * 20 END), 0) AS assignment_score,
               COALESCE(MAX(CASE WHEN exam_type = 'test' THEN score / max_score * 20 END), 0) AS test_score,
               COALESCE(MAX(CASE WHEN exam_type = 'exam' THEN score / max_score * 60 END), 0) AS exam_score
        FROM results
        GROUP BY enrollment_id, subject_id, term
      ) grouped
        ON grouped.enrollment_id = r.enrollment_id
       AND grouped.subject_id = r.subject_id
       AND grouped.term = r.term
      SET r.assignment_score = grouped.assignment_score,
          r.test_score = grouped.test_score,
          r.exam_score = grouped.exam_score,
          r.total_score = grouped.assignment_score + grouped.test_score + grouped.exam_score
    `);

    await pool.query(`
      DELETE r1 FROM results r1
      JOIN results r2
        ON r1.enrollment_id = r2.enrollment_id
       AND r1.subject_id = r2.subject_id
       AND r1.term = r2.term
       AND r1.id > r2.id
    `);
  }

  await pool.query(`
    UPDATE results
    SET grade = CASE
      WHEN total_score >= 70 THEN 'A'
      WHEN total_score >= 60 THEN 'B'
      WHEN total_score >= 50 THEN 'C'
      WHEN total_score >= 45 THEN 'D'
      WHEN total_score >= 40 THEN 'E'
      ELSE 'F'
    END
  `);

  const [indexes] = await pool.query("SHOW INDEX FROM results");
  const indexNames = new Set(indexes.map((index) => index.Key_name));

  if (names.has("exam_type") || names.has("score") || names.has("max_score")) {
    if (!indexNames.has("idx_results_enrollment")) {
      await pool.query("ALTER TABLE results ADD INDEX idx_results_enrollment (enrollment_id)");
    }
    if (indexNames.has("uq_result")) await pool.query("ALTER TABLE results DROP INDEX uq_result");

    const [table] = await pool.query("SHOW CREATE TABLE results");
    const createTable = table[0]["Create Table"];
    if (createTable.includes("chk_score")) {
      await pool.query("ALTER TABLE results DROP CHECK chk_score");
    }
    if (names.has("exam_type")) await pool.query("ALTER TABLE results DROP COLUMN exam_type");
    if (names.has("score")) await pool.query("ALTER TABLE results DROP COLUMN score");
    if (names.has("max_score")) await pool.query("ALTER TABLE results DROP COLUMN max_score");
  }

  const [indexesAfterDrop] = await pool.query("SHOW INDEX FROM results");
  const finalIndexNames = new Set(indexesAfterDrop.map((index) => index.Key_name));
  if (!finalIndexNames.has("uq_result")) {
    await pool.query("ALTER TABLE results ADD UNIQUE KEY uq_result (enrollment_id, subject_id, term)");
  }
  if (finalIndexNames.has("idx_results_enrollment")) {
    await pool.query("ALTER TABLE results DROP INDEX idx_results_enrollment");
  }

  const [tableAfterAlter] = await pool.query("SHOW CREATE TABLE results");
  const createTableAfterAlter = tableAfterAlter[0]["Create Table"];
  const constraints = [
    ["chk_assignment_score", "ALTER TABLE results ADD CONSTRAINT chk_assignment_score CHECK (assignment_score >= 0 AND assignment_score <= 20)"],
    ["chk_test_score", "ALTER TABLE results ADD CONSTRAINT chk_test_score CHECK (test_score >= 0 AND test_score <= 20)"],
    ["chk_exam_score", "ALTER TABLE results ADD CONSTRAINT chk_exam_score CHECK (exam_score >= 0 AND exam_score <= 60)"],
    ["chk_total_score", "ALTER TABLE results ADD CONSTRAINT chk_total_score CHECK (total_score >= 0 AND total_score <= 100)"],
  ];
  for (const [name, statement] of constraints) {
    if (!createTableAfterAlter.includes(name)) await pool.query(statement);
  }
}

module.exports = { migrateCombinedResults };
