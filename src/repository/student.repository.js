const { pool, withTransaction } = require("../config/db");

const SELECT_STUDENT = `
  SELECT s.id, s.user_id, s.admission_no, s.first_name, s.last_name, s.gender, s.date_of_birth,
         s.guardian_name, s.guardian_phone, s.address, u.email, u.is_active,
         c.id AS class_id, c.name AS class_name, c.academic_year
    FROM students s
    JOIN users u ON u.id = s.user_id
    LEFT JOIN enrollments e ON e.student_id = s.id AND e.status = 'active'
    LEFT JOIN classes c ON c.id = e.class_id`;

const insertStudentWithUser = async ({
  email,
  passwordHash,
  admission_no,
  first_name,
  last_name,
  gender = null,
  date_of_birth = null,
  guardian_name = null,
  guardian_phone = null,
  address = null,
}) =>
  withTransaction(async (conn) => {
    const [user] = await conn.execute(
      'INSERT INTO users (email, password_hash, role) VALUES (?, ?, "student")',
      [email, passwordHash],
    );
    const [student] = await conn.execute(
      `INSERT INTO students (user_id, admission_no, first_name, last_name, gender, date_of_birth,
                             guardian_name, guardian_phone, address)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        user.insertId,
        admission_no,
        first_name,
        last_name,
        gender,
        date_of_birth,
        guardian_name,
        guardian_phone,
        address,
      ],
    );
    return student.insertId;
  });

const enrollStudent = (studentId, classId) =>
  pool.execute(
    "INSERT INTO enrollments (student_id, class_id) VALUES (?, ?)",
    [studentId, classId],
  );

const getStudentById = (id) =>
  pool.execute(`${SELECT_STUDENT} WHERE s.id = ?`, [id]);

module.exports = {
  SELECT_STUDENT,
  insertStudentWithUser,
  enrollStudent,
  getStudentById,
};
