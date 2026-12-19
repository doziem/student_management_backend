const bcrypt = require("bcryptjs");
const { pool } = require("../config/db");
const { createUniqueNumber } = require("../scripts/generator");
const {
  insertStudentWithUser,
  enrollStudent: enrollStudentRepository,
  getStudentById,
  getStudents: getStudentsRepository,
  getEnrollments: getEnrollmentsRepository,
  getEnrollment,
  getStudentSubjects: getStudentSubjectsRepository,
  getAvailableSubjects: getAvailableSubjectsRepository,
  enrollSubject: enrollSubjectRepository,
} = require("../repository/student.repository");
const { AppError } = require("../util");

const nullIfUndefined = (value) => value ?? null;

const positiveId = (value, label) => {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id < 1) throw new AppError(`Invalid ${label} ID`, 400);
  return id;
};

const ensureStudentOwner = (req, studentId) => {
  if (req.user.role === "admin") return;
  if (req.user.role === "student" && req.user.student_id === studentId) return;
  throw new AppError("You can only access your own student enrollments", 403);
};

const getStudents = async () => (await getStudentsRepository())[0];

const getEnrollments = async (req) => {
  const studentId = positiveId(req.params.studentId, "student");
  ensureStudentOwner(req, studentId);
  const [students] = await getStudentById(studentId);
  if (!students.length) throw new AppError("Student not found", 404);
  return (await getEnrollmentsRepository(studentId))[0];
};

const getStudentSubjects = async (req) => {
  const studentId = positiveId(req.params.studentId, "student");
  const enrollmentId = positiveId(req.params.enrollmentId, "enrollment");
  ensureStudentOwner(req, studentId);
  const [enrollments] = await getEnrollment(studentId, enrollmentId);
  if (!enrollments.length) throw new AppError("Enrollment not found", 404);
  return (await getStudentSubjectsRepository(enrollmentId))[0];
};

const getAvailableSubjects = async (req) => {
  const studentId = positiveId(req.params.studentId, "student");
  const enrollmentId = positiveId(req.params.enrollmentId, "enrollment");
  ensureStudentOwner(req, studentId);
  const [enrollments] = await getEnrollment(studentId, enrollmentId);
  if (!enrollments.length || enrollments[0].status !== "active") {
    throw new AppError("Active enrollment not found", 404);
  }
  return (await getAvailableSubjectsRepository(studentId, enrollmentId))[0];
};

const enrollSubject = async (req) => {
  const studentId = positiveId(req.params.studentId, "student");
  const enrollmentId = positiveId(req.params.enrollmentId, "enrollment");
  ensureStudentOwner(req, studentId);
  try {
    const [result] = await enrollSubjectRepository(studentId, enrollmentId, req.body.subject_id, req.body.term);
    if (!result.affectedRows) throw new AppError("Active enrollment or class subject for this term not found", 404);
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") throw new AppError("Student is already enrolled in this subject for this term", 409);
    throw error;
  }
};

const enrollStudent = async (req) => {
  const studentId = positiveId(req.params.studentId, "student");
  ensureStudentOwner(req, studentId);

  try {
    const [result] = await enrollStudentRepository(studentId, req.body.class_id);
    return {
      id: result.insertId,
      student_id: studentId,
      class_id: req.body.class_id,
      status: "active",
    };
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      throw new AppError("Student is already enrolled in this class", 409);
    }
    if (error.code === "ER_NO_REFERENCED_ROW_2") {
      throw new AppError("Student or class was not found", 404);
    }
    throw error;
  }
};

const createStudent = async (req) => {
  const reqBody = req.body;
  const passwordHash = await bcrypt.hash(reqBody.password, 12);

  let id;
  try {
    const created = await createUniqueNumber("student", pool, (admissionNo) =>
      insertStudentWithUser({
        ...reqBody,
        admission_no: admissionNo,
        passwordHash,
        gender: nullIfUndefined(reqBody.gender),
        date_of_birth: nullIfUndefined(reqBody.date_of_birth),
        guardian_name: nullIfUndefined(reqBody.guardian_name),
        guardian_phone: nullIfUndefined(reqBody.guardian_phone),
        address: nullIfUndefined(reqBody.address),
      }),
    );
    id = created.result;
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      throw new AppError("Email is already in use", 409);
    }
    throw error;
  }

  const [rows] = await getStudentById(id);

  return rows[0];
};

module.exports = {
  createStudent,
  enrollStudent,
  getStudents,
  getEnrollments,
  getStudentSubjects,
  getAvailableSubjects,
  enrollSubject,
};
