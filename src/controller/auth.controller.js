const { createStudent } = require("../service/student.service");
const { createTeacher } = require("../service/teacher.service");
const authService = require("../service/auth.service");

const register = async (req, res) => {
  if (req.body.role === "teacher") {
    const teacher = await createTeacher(req);
    return res.status(201).json({ teacher });
  }

  const student = await createStudent(req);
  return res.status(201).json({ student });
};

const login = async (req, res) => {
  const data = await authService.login(req);
  res.json(data);
};

const userProfile = async (req, res) => {
  const data = await authService.userProfile(req);
  res.json(data);
};

const changePassword = async (req, res) => {
  const data = await authService.changePassword(req);
  res.json(data);
};

module.exports = { register, login, userProfile, changePassword };
