const { pool } = require("../config/db");

const getUserByEmail = async (email) => {
  return pool.execute(
    "SELECT id, email, password_hash, role, is_active FROM users WHERE email = ?",
    [email],
  );
};
const loadUser = async (payload) => {
  return pool.execute(
    `SELECT u.id, u.email, u.role, u.is_active, t.id AS teacher_id, s.id AS student_id
       FROM users u
       LEFT JOIN teachers t ON t.user_id = u.id
       LEFT JOIN students s ON s.user_id = u.id
      WHERE u.id = ?`,
    [payload],
  );
};

const getUserByEmailOnly = (email) =>
  pool.execute("SELECT id FROM users WHERE email = ?", [email]);

const createAdmin = (email, passwordHash) =>
  pool.execute(
    'INSERT INTO users (email, password_hash, role) VALUES (?, ?, "admin")',
    [email, passwordHash],
  );

module.exports = {
  getUserByEmail,
  loadUser,
  getUserByEmailOnly,
  createAdmin,
};
