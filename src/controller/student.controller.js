const {
  createStudent: createStudentService,
  enrollStudent: enrollStudentService,
} = require("../service/student.service");

const createStudent = async (req, res) => {
  const student = await createStudentService(req);
  res.status(201).json({ student });
};

const enrollStudent = async (req, res) => {
  const enrollment = await enrollStudentService(req);
  res.status(201).json({ enrollment });
};

module.exports = { createStudent, enrollStudent };
