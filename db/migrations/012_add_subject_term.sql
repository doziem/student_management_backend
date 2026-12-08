ALTER TABLE subjects
  ADD COLUMN term ENUM('first','second','third') NOT NULL DEFAULT 'first' AFTER code;
