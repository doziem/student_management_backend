INSERT INTO class_subjects (class_id, subject_id, teacher_id, term)
SELECT cs.class_id, cs.subject_id, cs.teacher_id, terms.term
FROM class_subjects cs
JOIN (SELECT 'second' AS term UNION ALL SELECT 'third') terms
WHERE cs.term = 'first'
