async function migrateClassSubjectTerm(pool) {
  const [columns] = await pool.query(
    "SHOW COLUMNS FROM class_subjects LIKE 'term'",
  );
  if (columns.length === 0) {
    await pool.query(
      "ALTER TABLE class_subjects ADD COLUMN term ENUM('first','second','third') NOT NULL DEFAULT 'first'",
    );
  }

  const [indexes] = await pool.query(
    "SHOW INDEX FROM class_subjects WHERE Key_name = 'uq_class_subject_term'",
  );
  if (indexes.length === 0) {
    await pool.query(
      "ALTER TABLE class_subjects ADD UNIQUE KEY uq_class_subject_term (class_id, subject_id, term)",
    );
  }
}

module.exports = { migrateClassSubjectTerm };
