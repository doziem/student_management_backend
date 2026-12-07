const { createStudent } = require("../service/student.service");
const { createTeacher } = require("../service/teacher.service");
const { login } = require("../service/auth.service");

const register = async (req, res) => {
  if (req.body.role === "teacher") {
    return createTeacher(req, res);
  }

  return createStudent(req, res);
};

module.exports = { register, login };
