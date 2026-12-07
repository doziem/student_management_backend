const { pool } = require("../config/db");
const bcrypt = require("bcryptjs");

const getTeacherById = async (teacherId) => {
  return pool.execute(
    "SELECT id, staff_no, first_name, last_name, phone, qualification FROM teachers WHERE id = ?",
    [teacherId],
  );
};

const getStudentById = async (studentId) => {
  return pool.execute(
    `SELECT id, admission_no, first_name, last_name, gender, date_of_birth,
     guardian_name, guardian_phone, address FROM students WHERE id = ?`,
    [studentId],
  );
};

const getUserById = async (userId) => {
  return pool.execute("SELECT password_hash FROM users WHERE id = ?", [userId]);
};

const updatePassword = async (next, userId) => {
  return pool.execute("UPDATE users SET password_hash = ? WHERE id = ?", [
    await bcrypt.hash(next, 12),
    userId,
  ]);
};

module.exports = {
  getTeacherById,
  getStudentById,
  getUserById,
  updatePassword,
};
