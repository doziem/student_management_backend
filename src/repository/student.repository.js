const { pool, withTransaction } = require("../config/db");
const { AppError } = require("../util");
const { paginateQuery } = require("./pagination");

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

const getStudents = (pagination) => {
  const where = `FROM students s JOIN users u ON u.id = s.user_id
    WHERE u.is_active = 1`;
  const select = `SELECT s.id, s.admission_no, s.first_name, s.last_name
    ${where} ORDER BY s.last_name, s.first_name, s.id`;
  if (pagination) {
    return paginateQuery(pool, select, `SELECT COUNT(*) AS total ${where}`, [], pagination)
      .then(({ rows, total }) => [{ rows, total }]);
  }
  return pool.execute(select);
};

const getEnrollments = (studentId, pagination) => {
  const where = `FROM enrollments e JOIN classes c ON c.id = e.class_id
    WHERE e.student_id = ?`;
  const select = `SELECT e.id, e.student_id, e.class_id, e.status, c.name AS class_name, c.academic_year
    ${where} ORDER BY c.academic_year DESC, c.name, e.id`;
  if (pagination) {
    return paginateQuery(pool, select, `SELECT COUNT(*) AS total ${where}`, [studentId], pagination)
      .then(({ rows, total }) => [{ rows, total }]);
  }
  return pool.execute(select, [studentId]);
};

const getEnrollment = (studentId, enrollmentId) =>
  pool.execute("SELECT id, class_id, status FROM enrollments WHERE id = ? AND student_id = ?", [enrollmentId, studentId]);

const getStudentSubjects = (enrollmentId, pagination) => {
  const where = `FROM student_subjects ss JOIN subjects s ON s.id = ss.subject_id
    WHERE ss.enrollment_id = ?`;
  const select = `SELECT ss.subject_id, ss.term, s.name AS subject_name, s.code AS subject_code
    ${where} ORDER BY FIELD(ss.term, 'first', 'second', 'third'), s.name, ss.subject_id`;
  if (pagination) {
    return paginateQuery(pool, select, `SELECT COUNT(*) AS total ${where}`, [enrollmentId], pagination)
      .then(({ rows, total }) => [{ rows, total }]);
  }
  return pool.execute(select, [enrollmentId]);
};

const getAvailableSubjects = (studentId, enrollmentId, pagination) => {
  const where = `FROM enrollments e
    JOIN class_subjects cs ON cs.class_id = e.class_id
    JOIN subjects s ON s.id = cs.subject_id
    WHERE e.id = ? AND e.student_id = ? AND e.status = 'active'
      AND NOT EXISTS (
        SELECT 1 FROM student_subjects ss
        WHERE ss.enrollment_id = e.id AND ss.subject_id = cs.subject_id AND ss.term = cs.term
      )`;
  const select = `SELECT cs.subject_id, cs.term, s.name AS subject_name, s.code AS subject_code
    ${where} ORDER BY FIELD(cs.term, 'first', 'second', 'third'), s.name, cs.subject_id`;
  if (pagination) {
    return paginateQuery(
      pool,
      select,
      `SELECT COUNT(*) AS total ${where}`,
      [enrollmentId, studentId],
      pagination,
    ).then(({ rows, total }) => [{ rows, total }]);
  }
  return pool.execute(select, [enrollmentId, studentId]);
};

const enrollStudent = (studentId, classId) => withTransaction(async (conn) => {
  const [classes] = await conn.execute("SELECT id, academic_year FROM classes WHERE id = ? FOR UPDATE", [classId]);
  if (!classes.length) throw new AppError("Class not found", 404);
  const [students] = await conn.execute("SELECT id FROM students WHERE id = ? FOR UPDATE", [studentId]);
  if (!students.length) throw new AppError("Student not found", 404);
  const [active] = await conn.execute(
    `SELECT e.id FROM enrollments e JOIN classes c ON c.id = e.class_id
     WHERE e.student_id = ? AND e.status = 'active' AND c.academic_year = ? FOR UPDATE`,
    [studentId, classes[0].academic_year],
  );
  if (active.length) throw new AppError("Student already has an active class for this academic year", 409);
  return conn.execute("INSERT INTO enrollments (student_id, class_id) VALUES (?, ?)", [studentId, classId]);
});

const enrollSubject = (studentId, enrollmentId, subjectId, term) =>
  pool.execute(`INSERT INTO student_subjects (enrollment_id, subject_id, term)
    SELECT e.id, cs.subject_id, cs.term FROM enrollments e
    JOIN class_subjects cs ON cs.class_id = e.class_id
    WHERE e.id = ? AND e.student_id = ? AND e.status = 'active'
      AND cs.subject_id = ? AND cs.term = ?`, [enrollmentId, studentId, subjectId, term]);

const getStudentById = (id) =>
  pool.execute(`${SELECT_STUDENT} WHERE s.id = ?`, [id]);

module.exports = {
  SELECT_STUDENT,
  insertStudentWithUser,
  getStudents,
  getEnrollments,
  enrollStudent,
  getEnrollment,
  getStudentSubjects,
  getAvailableSubjects,
  enrollSubject,
  getStudentById,
};
