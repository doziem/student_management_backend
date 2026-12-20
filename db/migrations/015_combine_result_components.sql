CREATE INDEX idx_results_enrollment ON results (enrollment_id);

ALTER TABLE results
  ADD COLUMN assignment_score DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  ADD COLUMN test_score DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  ADD COLUMN exam_score DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  ADD COLUMN total_score DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  ADD COLUMN grade ENUM('A','B','C','D','E','F') NULL;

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
    r.total_score = grouped.assignment_score + grouped.test_score + grouped.exam_score;

DELETE r1 FROM results r1
JOIN results r2
  ON r1.enrollment_id = r2.enrollment_id
 AND r1.subject_id = r2.subject_id
 AND r1.term = r2.term
 AND r1.id > r2.id;

ALTER TABLE results
  DROP INDEX uq_result,
  DROP CHECK chk_score,
  DROP COLUMN exam_type,
  DROP COLUMN score,
  DROP COLUMN max_score,
  ADD UNIQUE KEY uq_result (enrollment_id, subject_id, term),
  ADD CONSTRAINT chk_assignment_score CHECK (assignment_score >= 0 AND assignment_score <= 20),
  ADD CONSTRAINT chk_test_score CHECK (test_score >= 0 AND test_score <= 20),
  ADD CONSTRAINT chk_exam_score CHECK (exam_score >= 0 AND exam_score <= 60),
  ADD CONSTRAINT chk_total_score CHECK (total_score >= 0 AND total_score <= 100);

UPDATE results
SET grade = CASE
  WHEN total_score >= 70 THEN 'A'
  WHEN total_score >= 60 THEN 'B'
  WHEN total_score >= 50 THEN 'C'
  WHEN total_score >= 45 THEN 'D'
  WHEN total_score >= 40 THEN 'E'
  ELSE 'F'
END;

DROP INDEX idx_results_enrollment ON results;
