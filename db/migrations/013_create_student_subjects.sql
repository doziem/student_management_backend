CREATE TABLE IF NOT EXISTS student_subjects (
  enrollment_id INT UNSIGNED NOT NULL,
  subject_id INT UNSIGNED NOT NULL,
  term ENUM('first','second','third') NOT NULL,
  PRIMARY KEY (enrollment_id, subject_id, term),
  CONSTRAINT fk_ss_enrollment FOREIGN KEY (enrollment_id) REFERENCES enrollments(id) ON DELETE CASCADE,
  CONSTRAINT fk_ss_subject FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
