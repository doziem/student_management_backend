CREATE TABLE IF NOT EXISTS results (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  enrollment_id INT UNSIGNED NOT NULL,
  subject_id    INT UNSIGNED NOT NULL,
  term          ENUM('first','second','third') NOT NULL,
  exam_type     ENUM('assignment','test','exam') NOT NULL,
  score         DECIMAL(5,2) NOT NULL,
  max_score     DECIMAL(5,2) NOT NULL DEFAULT 100.00,
  remarks       VARCHAR(255) NULL,
  recorded_by   INT UNSIGNED NULL,
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_result (enrollment_id, subject_id, term, exam_type),
  INDEX idx_results_subject (subject_id),
  CONSTRAINT chk_score CHECK (max_score > 0 AND score >= 0 AND score <= max_score),
  CONSTRAINT fk_res_enrollment FOREIGN KEY (enrollment_id) REFERENCES enrollments(id) ON DELETE CASCADE,
  CONSTRAINT fk_res_subject FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE,
  CONSTRAINT fk_res_user FOREIGN KEY (recorded_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
