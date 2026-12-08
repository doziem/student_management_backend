INSERT INTO student_subjects (enrollment_id, subject_id, term)
SELECT existing.enrollment_id, existing.subject_id, existing.term
FROM (
  SELECT e.id AS enrollment_id, cs.subject_id, cs.term
  FROM enrollments e JOIN class_subjects cs ON cs.class_id = e.class_id
  UNION
  SELECT enrollment_id, subject_id, term FROM results
) AS existing
WHERE NOT EXISTS (
  SELECT 1 FROM student_subjects ss
  WHERE ss.enrollment_id = existing.enrollment_id
    AND ss.subject_id = existing.subject_id AND ss.term = existing.term
)
