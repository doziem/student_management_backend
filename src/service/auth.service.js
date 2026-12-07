const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { AppError } = require("../util");
const {
  getTeacherById,
  getStudentById,
  getUserById,
  updatePassword,
} = require("../repository/auth.repository");
const { getUserByEmail } = require("../repository/user.repository");

const login = async (req, res) => {
  const { email, password } = req.body;

  const [rows] = await getUserByEmail(email);

  const user = rows[0];

  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    throw new AppError("Invalid email or password", 401);
  }
  if (!user.is_active)
    throw new AppError("This account has been disabled", 403);

  if (!process.env.JWT_SECRET) {
    throw new AppError("Authentication is not configured", 500);
  }

  const token = jwt.sign(
    { sub: user.id, role: user.role },
    process.env.JWT_SECRET,
    {
      expiresIn: process.env.JWT_EXPIRES_IN || "8h",
    },
  );
  res.json({
    token,
    user: { id: user.id, email: user.email, role: user.role },
  });
};

const userProfile = async (req, res) => {
  const {
    id,
    email,
    role,
    teacher_id: teacherId,
    student_id: studentId,
  } = req.user;
  let profile = null;
  if (teacherId) {
    [[profile]] = await getTeacherById(teacherId);
  } else if (studentId) {
    [[profile]] = await getStudentById(studentId);
  }
  res.json({ user: { id, email, role }, profile });
};

const changePassword = async (req, res) => {
  const { current_password: current, new_password: next } = req.body;

  const [[row]] = await getUserById(req.user.id);

  if (!(await bcrypt.compare(current, row.password_hash))) {
    throw new AppError("Current password is incorrect", 400);
  }

  await updatePassword(next, req.user.id);

  res.json({ message: "Password changed" });
};

module.exports = { login, userProfile, changePassword };
