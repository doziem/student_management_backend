ALTER TABLE class_subjects
  ADD COLUMN term ENUM('first','second','third') NOT NULL DEFAULT 'first',
  ADD UNIQUE KEY uq_class_subject_term (class_id, subject_id, term)
