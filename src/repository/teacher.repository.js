const { pool, withTransaction } = require("../config/db");

const SELECT_TEACHER = `
  SELECT t.id, t.user_id, t.staff_no, t.first_name, t.last_name, t.phone, t.qualification,
  u.email, u.is_active
  FROM teachers t JOIN users u ON u.id = t.user_id`;

const insertTeacherWithUser = ({
  email,
  passwordHash,
  staffNo,
  firstName,
  lastName,
  phone,
  qualification,
}) =>
  withTransaction(async (conn) => {
    const [user] = await conn.execute(
      'INSERT INTO users (email, password_hash, role) VALUES (?, ?, "teacher")',
      [email, passwordHash],
    );
    const [teacher] = await conn.execute(
      `INSERT INTO teachers
        (user_id, staff_no, first_name, last_name, phone, qualification)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [user.insertId, staffNo, firstName, lastName, phone, qualification],
    );
    return teacher.insertId;
  });

const getTeacherById = (id) =>
  pool.execute(`${SELECT_TEACHER} WHERE t.id = ?`, [id]);

const getTeachers = () =>
  pool.execute(
    `SELECT t.id, t.staff_no, t.first_name, t.last_name
     FROM teachers t JOIN users u ON u.id = t.user_id
     WHERE u.is_active = 1 ORDER BY t.last_name, t.first_name, t.id`,
  );

module.exports = {
  SELECT_TEACHER,
  insertTeacherWithUser,
  getTeacherById,
  getTeachers,
};
