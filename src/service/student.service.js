const bcrypt = require("bcryptjs");
const {
  insertStudentWithUser,
  enrollStudent: enrollStudentRepository,
  getStudentById,
} = require("../repository/student.repository");
const { AppError } = require("../util");

const nullIfUndefined = (value) => value ?? null;

const enrollStudent = async (req) => {
  const studentId = Number(req.params.studentId);
  if (!Number.isSafeInteger(studentId) || studentId < 1) {
    throw new AppError("Invalid student ID", 400);
  }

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
    id = await insertStudentWithUser({
      ...reqBody,
      passwordHash,
      gender: nullIfUndefined(reqBody.gender),
      date_of_birth: nullIfUndefined(reqBody.date_of_birth),
      guardian_name: nullIfUndefined(reqBody.guardian_name),
      guardian_phone: nullIfUndefined(reqBody.guardian_phone),
      address: nullIfUndefined(reqBody.address),
    });
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      throw new AppError("Email or admission number is already in use", 409);
    }
    throw error;
  }

  const [rows] = await getStudentById(id);

  return rows[0];
};

module.exports = { createStudent, enrollStudent };
