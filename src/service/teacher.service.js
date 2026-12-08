const {
  insertTeacherWithUser,
  getTeacherById,
} = require("../repository/teacher.repository");
const { getUserByEmail } = require("../repository/user.repository");
const { AppError } = require("../util");
const bcrypt = require("bcryptjs");

const nullIfUndefined = (value) => value ?? null;

const createTeacher = async (req) => {
  const requestBody = req.body;
  const [existingUsers] = await getUserByEmail(requestBody.email);

  if (existingUsers.length > 0) {
    throw new AppError("An account already exists with this email", 409);
  }

  const passwordHash = await bcrypt.hash(requestBody.password, 12);
  let id;
  try {
    id = await insertTeacherWithUser({
      email: requestBody.email,
      passwordHash,
      staffNo: requestBody.staff_no,
      firstName: requestBody.first_name,
      lastName: requestBody.last_name,
      phone: nullIfUndefined(requestBody.phone),
      qualification: nullIfUndefined(requestBody.qualification),
    });
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      throw new AppError("Email or staff number is already in use", 409);
    }
    throw error;
  }

  const [rows] = await getTeacherById(id);
  return rows[0];
};

module.exports = { createTeacher };
